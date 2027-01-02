import styles from "./page.module.css";
export default function NotFound() {
  return (
    <main className={styles.guest}>
      <div className="max-w-md text-center">
        <h1 className="text-4xl font-semibold">Invitation unavailable</h1>
        <p className="mt-4">
          Check the link or ask your host for a current invitation.
        </p>
      </div>
    </main>
  );
}
