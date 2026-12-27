import { useBeforeUnload, useBlocker } from 'react-router';
import { hasUnsaved } from '../lib/unsaved.js';
import ConfirmDialog from './ConfirmDialog.jsx';

/** Asks before a link, the back button or closing the tab loses unsaved answers. */
export default function UnsavedGuard() {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => currentLocation.pathname !== nextLocation.pathname && hasUnsaved());
  useBeforeUnload((event) => { if (hasUnsaved()) event.preventDefault(); });
  if (blocker.state !== 'blocked') return null;
  return (
    <ConfirmDialog title="Leave without saving?" text="The choices you made on this page aren’t saved yet."
      confirmLabel="Leave" cancelLabel="Stay here" onConfirm={() => blocker.proceed()} onCancel={() => blocker.reset()} />
  );
}
