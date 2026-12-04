const logo = new URL("../assets/studytrack-logo.png", import.meta.url).href;
const mark = new URL("../assets/studytrack-mark.png", import.meta.url).href;

export default function BrandLogo({ withMark = false }: { withMark?: boolean }) {
  return (
    <>
      <img
        className={
          withMark ? "studytrack-logo studytrack-logo--full" : "studytrack-logo"
        }
        src={logo}
        alt="StudyTrack"
        width={1511}
        height={439}
        decoding="async"
      />
      {withMark && (
        <img
          className="studytrack-logo studytrack-logo--mark"
          src={mark}
          alt=""
          aria-hidden="true"
          width={256}
          height={256}
          decoding="async"
        />
      )}
    </>
  );
}
