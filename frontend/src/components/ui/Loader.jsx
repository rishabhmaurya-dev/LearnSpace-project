import styles from "./Loader.module.css";

export default function Loader({
  fullScreen = true,
  message = "",
  compact = false,
}) {
  const containerClass = fullScreen
    ? styles.fullScreen
    : compact
      ? styles.compact
      : styles.container;

  return (
    <div
      className={containerClass}
      role="status"
      aria-live="polite"
      aria-label="Loading"
    >
      <div className={styles.spinnerWrapper}>
        <div className={styles.spinnerOuter} />
        <div className={styles.spinnerInner} />
      </div>
      {message && <p className={styles.text}>{message}</p>}
    </div>
  );
}
