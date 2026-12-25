/** What stands in the place of a page from the click until it is there. */
export default function Loading() {
  return (
    <div className="blank" aria-busy="true">
      <p className="unseen" role="status">Φορτώνει…</p>
      <i className="title" /><i /><i className="tall" />
    </div>
  );
}
