"""Makes public/photo/512, for phones and slow lines, from the large photographs next to it: python3 tools/photo-small.py [name ...]
AVIF, a third smaller than the JPEG that stood here and nearer to the original. It takes longer to open, but at this size that is a tenth of a second for all of them."""
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from PIL import Image

PHOTO = Path(__file__).parent.parent / 'public/photo'
def small(f):
    # colours, normals and heights are numbers in all three channels, so none of them may be coarser (4:4:4)
    Image.open(f).convert('RGB').resize((512, 512), Image.LANCZOS).save(PHOTO / '512' / (f.stem + '.avif'), quality=50 if '_h' in f.stem else 60, subsampling='4:4:4', speed=2)

if __name__ == '__main__':
    names = sys.argv[1:]
    with ProcessPoolExecutor() as ex: list(ex.map(small, [f for f in sorted(PHOTO.glob('[gw]_*.jpg')) if not names or f.stem in names]))
