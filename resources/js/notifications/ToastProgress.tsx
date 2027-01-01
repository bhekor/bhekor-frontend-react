/** @jsxImportSource react */
/**
 * React auto-dismiss progress indicator. Shares duration/pause behaviour and
 * animation CSS with the Vue component.
 */
import type { NotificationType } from '@core/notifications/types';
import { progressColorClasses } from '@core/notifications/ui/classes';

interface ToastProgressProps {
    type: NotificationType;
    duration: number;
    paused?: boolean;
}

/** Thin progress bar rendered along the bottom edge of a toast. */
export function ToastProgress({ type, duration, paused = false }: ToastProgressProps) {
    return (
        <div className="bkr-toast__progress absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-transparent" aria-hidden="true">
            <div
                className={`bkr-toast__progress-bar h-full w-full origin-left ${progressColorClasses[type]}`}
                data-paused={paused ? 'true' : 'false'}
                style={{ animationDuration: `${duration}ms` }}
            />
        </div>
    );
}
