import Link from "next/link";
import LandingFrame from "./LandingFrame";
import styles from "./home.module.css";

export default function Home() {
  return (
    <LandingFrame>
      <div className={styles.intro}>
        <h1>EmployeeHub</h1>
        <p>Your people, connected.</p>
        <Link href="/login" prefetch={false}>
          Log in <span aria-hidden="true">&rarr;</span>
        </Link>
      </div>
    </LandingFrame>
  );
}
