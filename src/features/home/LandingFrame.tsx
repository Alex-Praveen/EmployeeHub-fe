import WebThreads from "@/components/backgrounds/WebThreads";
import styles from "./home.module.css";

export default function LandingFrame({ children }: { children: React.ReactNode }) {
  return (
    <main className={styles.landing}>
      <div aria-hidden="true" className={styles.backdrop}>
        <WebThreads
          className={styles.threads}
          colors={["#6966ff", "#cf54e6", "#548fff"]}
          backgroundColor="#0d0d24"
          coreColor="#eee7ff"
        />
      </div>
      {children}
    </main>
  );
}
