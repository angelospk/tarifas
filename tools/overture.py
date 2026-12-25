# Reads single regions out of the worldwide files of Overture Maps, without loading more than a few megabytes of them.   pip install pyarrow
import http.client, io, re, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import pyarrow.parquet as pq

RELEASE = '2026-12-16.0' # Overture keeps the last few: https://docs.overturemaps.org/release/
HOST = 'https://overturemaps-us-west-2.s3.amazonaws.com/'

def get(url, headers={}):
    for again in range(4):
        try: return urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=60).read()
        except (OSError, http.client.HTTPException) as e: error = e; time.sleep(1 + again) # a line that breaks off half way is no OSError
    raise error

class Remote(io.RawIOBase):
    """A file on the server, of which only what is asked for is loaded, a megabyte at least."""
    def __init__(self, key, size): self.key, self.size, self.at, self.kept = key, size, 0, []
    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.at
    def seek(self, to, whence=0): self.at = to + (0, self.at, self.size)[whence]; return self.at
    def read(self, n=-1):
        if n < 0: n = self.size - self.at
        have = next((k for k in self.kept if k[0] <= self.at and self.at + n <= k[0] + len(k[1])), None)
        if not have:
            index = max(0, self.size - (3 << 20)) # what is where stands at the end
            a, b = (index, self.size) if self.at > index else (self.at, min(self.size, self.at + max(n, 1 << 20)))
            have = a, get(HOST + self.key, {'Range': f'bytes={a}-{b - 1}'})
            self.kept = [*self.kept[-3:], have]
        self.at += n
        return have[1][self.at - n - have[0] : self.at - have[0]]

def files(folder):
    after = ''
    while after is not None:
        page = get(f'{HOST}?list-type=2&prefix={urllib.parse.quote(folder)}' + (f'&continuation-token={urllib.parse.quote(after, safe="")}' if after else '')).decode()
        yield from ((key, int(size)) for key, size in re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>', page))
        after = (re.findall(r'<NextContinuationToken>([^<]+)', page) or [None])[0]

def rows(theme, kind, area, columns):
    """Everything of one type whose box touches area (west, south, east, north), as dictionaries."""
    west, south, east, north = area
    def here(file):
        about = pq.ParquetFile(Remote(*file)).metadata
        names = [about.row_group(0).column(i).path_in_schema for i in range(about.num_columns)]
        for g in range(about.num_row_groups):
            x0, x1, y0, y1 = (about.row_group(g).column(names.index(f'bbox.{k}')).statistics for k in ('xmin', 'xmax', 'ymin', 'ymax'))
            if x0.min <= east and x1.max >= west and y0.min <= north and y1.max >= south: yield file, g
    def read(part):
        file, g = part
        for r in pq.ParquetFile(Remote(*file)).read_row_group(g, columns=[*columns, 'bbox']).to_pylist():
            b = r['bbox']
            if b['xmin'] <= east and b['xmax'] >= west and b['ymin'] <= north and b['ymax'] >= south: yield r
    with ThreadPoolExecutor(24) as many:
        parts = [p for some in many.map(lambda f: list(here(f)), files(f'release/{RELEASE}/theme={theme}/type={kind}/')) for p in some]
        return [r for some in many.map(lambda p: list(read(p)), parts) for r in some]
