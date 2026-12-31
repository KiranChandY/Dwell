/** While something loads: soft shapes of what is coming, in place of a blank page. */
export function Wait() { return <div className="wait" role="status" aria-label="Loading"><i /><i /><i /></div>; }
export function WaitCards({ title }: { /** under the sky, a line for the greeting too */ title?: boolean }) {
  return <div role="status" aria-label="Loading">{title && <div className="wait say-wait"><i /><i /></div>}
    <div className="deck">{[0, 1, 2].map((k) => <section key={k} className="card"><div className="wait"><i /><i /><i /></div></section>)}</div></div>;
}
