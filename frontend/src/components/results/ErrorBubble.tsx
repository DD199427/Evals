export function ErrorBubble({ message }: { message: string }) {
  return (
    <div className="error-bubble" role="alert">
      {message}
    </div>
  );
}
