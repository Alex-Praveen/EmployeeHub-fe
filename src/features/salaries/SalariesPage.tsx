import Records from "@/components/records/Records";
import { areaForRoute } from "@/config/workspace";
import styles from "./salaries.module.css";

export default function Page() {
  return (
    <section className={styles.workspace}>
      <Records area={areaForRoute("salaries")} />
    </section>
  );
}
