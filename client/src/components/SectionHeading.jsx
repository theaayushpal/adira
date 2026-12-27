import Icon from './Icon.jsx';

/** Icon tile, heading and one line of explanation, shared by setup and profile sections. */
export default function SectionHeading({ icon, title, children, as: Heading = 'h2', headingRef }) {
  return (
    <div className="section-heading">
      <span className="icon-tile"><Icon name={icon} size={26} /></span>
      <div>
        <Heading ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{title}</Heading>
        {children && <p>{children}</p>}
      </div>
    </div>
  );
}
