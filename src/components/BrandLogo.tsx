const logoLight = new URL("../assets/studytrack-logo.png", import.meta.url).href;
const logoDark = new URL("../assets/studytrack-logo-dark.png", import.meta.url)
  .href;
const markDark = new URL("../assets/studytrack-mark-dark.png", import.meta.url)
  .href;

export default function BrandLogo({
  withMark = false,
  surface = "auto",
}: {
  withMark?: boolean;
  surface?: "auto" | "dark";
}) {
  if (surface === "dark") {
    return (
      <>
        <img
          className={
            withMark
              ? "studytrack-logo studytrack-logo--full"
              : "studytrack-logo"
          }
          src={logoDark}
          alt="StudyTrack"
          width={1443}
          height={379}
          decoding="async"
        />
        {withMark && (
          <img
            className="studytrack-logo studytrack-logo--mark"
            src={markDark}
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

  return (
    <>
      <img
        className="studytrack-logo studytrack-logo--light"
        src={logoLight}
        alt="StudyTrack"
        width={1443}
        height={379}
        decoding="async"
      />
      <img
        className="studytrack-logo studytrack-logo--dark"
        src={logoDark}
        alt="StudyTrack"
        width={1443}
        height={379}
        decoding="async"
      />
    </>
  );
}
