/**
 * React adapter entry point.
 *
 * Usage:
 *   1. Wrap the app root with `<ToastProvider>` (or mount `<ToastContainer />` once).
 *   2. Import `toast` from `@/shared/notifications` anywhere in React code.
 */
import { useCallback, useSyncExternalStore } from 'react';
import { notificationManager, type NotificationManager } from '@core/notifications/manager';
import { toast } from '@core/notifications/toast';
import type { NotificationSnapshot } from '@core/notifications/types';
import { ToastContainer } from './ToastContainer';
import { ToastIcon } from './ToastIcon';
import { ToastItem } from './ToastItem';
import { ToastProgress } from './ToastProgress';
import { ToastProvider } from './ToastProvider';

export { notificationManager, toast, ToastContainer, ToastIcon, ToastItem, ToastProgress, ToastProvider };

/** Reactive notification snapshot for React components. */
export function useNotifications(manager: NotificationManager = notificationManager): NotificationSnapshot {
    const subscribe = useCallback((onStoreChange: () => void) => manager.subscribe(() => onStoreChange()), [manager]);
    const getSnapshot = useCallback(() => manager.getSnapshot(), [manager]);

    return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Convenience hook exposing the shared toast API. */
export function useToast(): { toast: typeof toast; manager: NotificationManager } {
    return { toast, manager: notificationManager };
}
