import { DitherName } from "./dither-name";
import { ScrambleText } from "./scramble-text";

const links = [
  { external: true, href: "https://x.com/stefangarofalo", label: "X" },
  { external: true, href: "https://github.com/stefan-garofalo", label: "GitHub" },
  { external: true, href: "https://www.linkedin.com/in/stefan-garofalo/", label: "LinkedIn" },
  { external: false, href: "/rss", label: "RSS" },
];

const Footer = () => (
  <footer className="relative mt-[calc(var(--pixel)*16)] bg-[var(--surface)]">
    <span aria-hidden="true" className="dither-fringe dither-fringe-up bottom-full" />
    <div className="frame pt-[clamp(48px,7vw,96px)] pb-[clamp(28px,3vw,40px)]">
      <ul className="m-0 -ml-3 flex list-none flex-wrap gap-x-2 gap-y-2 p-0" data-dither-in="">
        {links.map(({ external, href, label }) => (
          <li key={href}>
            <a
              className="font-pixel inline-flex min-h-11 items-center px-3 text-[17px] text-[var(--text-primary)] no-underline transition-colors hover:bg-[var(--accent)] hover:text-[var(--accent-ink)]"
              href={href}
              {...(external ? { rel: "noopener noreferrer", target: "_blank" } : {})}
            >
              <ScrambleText text={label} />
            </a>
          </li>
        ))}
      </ul>
      <DitherName text="Stefan Garofalo" />
      <p
        className="m-0 mt-6 text-[14px] text-[var(--text-secondary)]"
        data-dither-in=""
        data-dither-order="2"
      >
        © {new Date().getFullYear()} Stefan Garofalo. Writing on software engineering and
        AI-assisted development.
      </p>
    </div>
  </footer>
);

export default Footer;
