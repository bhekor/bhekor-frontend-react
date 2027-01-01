/** @jsxImportSource react */
/**
 * Optional React root wrapper. Mount `<ToastProvider />` once near the
 * application root (for example alongside the Inertia `<App />` component).
 * It renders children plus the single shared toast container.
 */
import type { ReactNode } from 'react';
import { notificationManager, type NotificationManager } from '@core/notifications/manager';
import { ToastContainer } from './ToastContainer';

interface ToastProviderProps {
    children?: ReactNode;
    manager?: NotificationManager;
}

/** Root provider that mounts the toast container exactly once. */
export function ToastProvider({ children, manager = notificationManager }: ToastProviderProps) {
    return (
        <>
            {children}
            <ToastContainer manager={manager} />
        </>
    );
}
