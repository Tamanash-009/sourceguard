import Link from "next/link";
import { FLAG_IDS, FLAG_META, STALE_AFTER_DAYS } from "@/domain/analysis";

export const metadata = {
  title: "Method and limits — SourceGuard",
  description:
    "Exactly what SourceGuard records, how each flag is derived, and what the tool does not and cannot verify.",
};

export default function MethodPage() {
  return (
    <div className="page page--prose">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Reviews</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Method</span>
      </nav>

      <article className="prose prose--wide">
        <p className="eyebrow">Method</p>
        <h1>What SourceGuard does, and what it refuses to do</h1>
        <p className="prose__lede">
          SourceGuard is a record, not a referee. You type the claim, you link the source, you attach the
          evidence, and you write the decision. The app does arithmetic on what you entered and shows the
          gaps. It never checks the world.
        </p>

        <h2>What it records</h2>
        <ul className="bullets">
          <li>
            <strong>Claims</strong>, typed by you, in the order you enter them, with an optional section.
          </li>
          <li>
            <strong>Sources</strong>, with a title, an optional URL, a publisher, a kind, the date you last
            checked it, and a free-text note.
          </li>
          <li>
            <strong>Evidence</strong>, attached by hand to a source: a quote you copied, a locator such as a
            page or table, and files such as screenshots. Files get a SHA-256 of the bytes you selected,
            computed in this browser.
          </li>
          <li>
            <strong>Links</strong> between a claim and a source, each marked by you as supporting,
            contradicting or unclear.
          </li>
          <li>
            <strong>Decisions</strong>: a review status per claim, a written decision, a reviewer note, and an
            append-only trail of what changed and when.
          </li>
        </ul>

        <h2>How each flag is derived</h2>
        <p>
          Every flag is a count or a comparison over values you entered. There is no model, no heuristic and
          no network call anywhere in this list.
        </p>
        <table className="flagtable">
          <caption className="sr-only">Flag rules</caption>
          <thead>
            <tr>
              <th scope="col">Flag</th>
              <th scope="col">Shown when</th>
            </tr>
          </thead>
          <tbody>
            {FLAG_IDS.map((flag) => (
              <tr key={flag}>
                <th scope="row">
                  <span className={`flag flag--${FLAG_META[flag].tone}`}>
                    <span className="flag__dot" aria-hidden="true" />
                    {FLAG_META[flag].label}
                  </span>
                </th>
                <td>{FLAG_META[flag].explain}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="prose__note">
          The stale-source check uses a fixed window of {STALE_AFTER_DAYS} days from the date you recorded
          as the last check. It is a nudge to look again, not a claim that the source changed.
        </p>

        <h2>What “backed” means in the report</h2>
        <p>
          A claim is counted as backed when it has at least one linked source, at least one attached quote,
          locator or file, and no conflict, contradiction-only, unclear-only, missing-evidence or
          dangling-source flag. The percentage in the report is that count divided by the number of claims.
        </p>
        <p>
          Backed describes the state of the record. It is not a claim about the world. A careful reviewer can
          attach a quote from a source that does not say what they think it says; SourceGuard cannot tell,
          and will not pretend to.
        </p>

        <h2>What it will not do</h2>
        <ul className="bullets">
          <li>It does not open, fetch, archive or screenshot a link. URLs are stored as text.</li>
          <li>It does not extract claims from a document. You decide what a claim is.</li>
          <li>It does not search for sources, suggest sources, or rank them.</li>
          <li>It does not score reliability, check a publication date, or detect a retraction.</li>
          <li>It does not detect disagreement between sources. You mark each source; the flag is the count.</li>
          <li>It does not tell you whether a claim is true, and there is no setting that makes it try.</li>
        </ul>

        <h2>Where the data lives</h2>
        <p>
          In this browser only, in IndexedDB under the name <code>sourceguard</code>. There is no account, no
          server, no analytics, no third-party script and no font fetched from a CDN. Clearing site data
          deletes the reviews, which is why the project file export exists: it is the backup.
        </p>
        <p>
          Attached files are stored as a downscaled preview plus the SHA-256 of the original bytes you chose.
          The original file is not kept. The hash lets someone else confirm that a file they hold is the same
          one you attached; it says nothing about what the file shows.
        </p>

        <h2>Exports</h2>
        <ul className="bullets">
          <li>
            <strong>Markdown report</strong> — the summary, the claim ledger, per-claim sources and evidence,
            conflicts, open items, the source library, and a closing list of what the report does not
            establish.
          </li>
          <li>
            <strong>CSV ledger</strong> — one row per claim for a spreadsheet. Cells that would start a
            formula are prefixed so a spreadsheet cannot execute them.
          </li>
          <li>
            <strong>Project JSON</strong> — the whole review, including the trail, to re-import here or keep as
            a record.
          </li>
        </ul>

        <h2>Accessibility</h2>
        <p>
          The interface is keyboard-operable end to end, dialogs trap focus and restore it on close, flags
          carry text as well as colour, the coverage meter exposes its value to assistive technology, and
          motion is dropped when the system asks for reduced motion. Automated checks run in the test suite;
          they are not a substitute for using the app with your own assistive technology.
        </p>

        <p className="prose__note">
          <Link href="/">Back to reviews</Link>
        </p>
      </article>
    </div>
  );
}
