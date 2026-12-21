export function ToastBanner({ message }: { message: string }) {
  return (
    <div className="hud-mission-toast dv-toast" role="status">
      <span className="dv-toast-dot" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
