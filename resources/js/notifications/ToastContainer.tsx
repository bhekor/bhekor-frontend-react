/** @jsxImportSource react */
/**
 * React viewport container. Subscribes to the shared manager through
 * `useSyncExternalStore`; React tears the subscription down on unmount.
 */
import { useCallback, useSyncExternalStore } from 'react';
import { notificationManager, type NotificationManager } from '@core/notifications/manager';
import '@core/notifications/styles/toast.css';
import { desktopPositionClasses, mobilePositionClasses } from '@core/notifications/ui/classes';
import { ToastItem } from './ToastItem';

interface ToastContainerProps {
    /** Optional manager override (tests or embedded contexts). Defaults to the shared singleton. */
    manager?: NotificationManager;
}

/** Renders the visible notifications for the given manager. */
export function ToastContainer({ manager = notificationManager }: ToastContainerProps) {
    const subscribe = useCallback((onStoreChange: () => void) => manager.subscribe(() => onStoreChange()), [manager]);
    const getSnapshot = useCallback(() => manager.getSnapshot(), [manager]);
    const snapshot = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
    const config = snapshot.config;

    const containerClasses = [
        'bkr-toast-container pointer-events-none fixed z-[200] flex flex-col gap-2 sm:inset-x-auto sm:w-[380px]',
        mobilePositionClasses[config.mobilePosition],
        desktopPositionClasses[config.position],
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <section aria-label="Notifications" className={containerClasses} data-position={config.position} data-mobile-position={config.mobilePosition}>
            {snapshot.visible.map((notification) => (
                <ToastItem
                    key={notification.id}
                    notification={notification}
                    pauseOnHover={config.pauseOnHover}
                    animations={config.animations}
                    onDismiss={(id) => manager.dismiss(id)}
                    onPause={(id) => manager.pause(id)}
                    onResume={(id) => manager.resume(id)}
                />
            ))}
        </section>
    );
}
