const logo = new URL("../assets/studytrack-logo.png", import.meta.url).href;

export default function BrandLogo() {
  return (
    <img
      className="studytrack-logo"
      src={logo}
      alt="StudyTrack"
      width={1536}
      height={1024}
      decoding="async"
    />
  );
}
