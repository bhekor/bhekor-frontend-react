/** @jsxImportSource react */
/**
 * A single React toast card. Mirrors the Vue `ToastItem` markup and behaviour:
 * icon, optional title/message, optional action, accessible close button and
 * optional progress indicator. All copy is rendered as text nodes (safe by default).
 */
import type { FocusEvent, KeyboardEvent, MouseEvent } from 'react';
import type { Notification } from '@core/notifications/types';
import { actionColorClasses } from '@core/notifications/ui/classes';
import { ToastIcon } from './ToastIcon';
import { ToastProgress } from './ToastProgress';

interface ToastItemProps {
    notification: Notification;
    pauseOnHover: boolean;
    animations: boolean;
    onDismiss: (id: string) => void;
    onPause: (id: string) => void;
    onResume: (id: string) => void;
}

function CloseGlyph() {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4"
            aria-hidden="true"
        >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
        </svg>
    );
}

/** One rendered notification. */
export function ToastItem({ notification, pauseOnHover, animations, onDismiss, onPause, onResume }: ToastItemProps) {
    const { id, type, exiting } = notification;
    const role = type === 'error' ? 'alert' : 'status';
    const ariaLive = type === 'error' ? 'assertive' : 'polite';

    const handleEnter = (): void => {
        if (pauseOnHover && !exiting) {
            onPause(id);
        }
    };

    const handleLeave = (): void => {
        if (pauseOnHover && !exiting) {
            onResume(id);
        }
    };

    const handleFocusIn = (): void => {
        if (pauseOnHover && !exiting) {
            onPause(id);
        }
    };

    const handleFocusOut = (event: FocusEvent<HTMLLIElement>): void => {
        if (!pauseOnHover || exiting) {
            return;
        }
        const next = event.relatedTarget as Node | null;
        if (!next || !event.currentTarget.contains(next)) {
            onResume(id);
        }
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLLIElement>): void => {
        if (event.key === 'Escape') {
            onDismiss(id);
        }
    };

    const handleDismissClick = (event: MouseEvent<HTMLButtonElement>): void => {
        event.stopPropagation();
        onDismiss(id);
    };

    const handleActionClick = (): void => {
        const action = notification.action;
        if (!action) {
            return;
        }
        try {
            const result = action.onClick();
            if (result instanceof Promise) {
                void result.catch(() => undefined);
            }
        } catch {
            // Action callbacks are application code; keep the toast usable.
        }
        if (action.dismissOnClick !== false) {
            onDismiss(id);
        }
    };

    const classes = [
        'bkr-toast pointer-events-auto relative flex w-full items-start gap-3 overflow-hidden rounded-xl border border-border bg-card p-3.5 pr-3 text-card-foreground shadow-lg shadow-black/5 transition-colors sm:w-[380px] dark:shadow-black/30',
        animations ? 'bkr-toast--animated' : '',
        exiting ? 'bkr-toast--exiting' : '',
        notification.paused ? 'bkr-toast--paused' : '',
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <li
            className={classes}
            role={role}
            aria-live={ariaLive}
            aria-atomic="true"
            data-type={type}
            data-toast-id={id}
            onMouseEnter={handleEnter}
            onMouseLeave={handleLeave}
            onFocus={handleFocusIn}
            onBlur={handleFocusOut}
            onKeyDown={handleKeyDown}
        >
            <ToastIcon type={type} />

            <div className="min-w-0 flex-1">
                {notification.title ? <p className="text-sm font-semibold leading-5 text-foreground">{notification.title}</p> : null}
                {notification.message ? (
                    <p className={`text-sm leading-5 text-muted-foreground ${notification.title ? 'mt-0.5' : ''}`}>{notification.message}</p>
                ) : null}
                {notification.action ? (
                    <button
                        type="button"
                        className={`mt-1.5 inline-flex items-center rounded-md text-sm font-semibold underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card ${actionColorClasses[type]}`}
                        onClick={handleActionClick}
                    >
                        {notification.action.label}
                    </button>
                ) : null}
            </div>

            {notification.dismissible ? (
                <button
                    type="button"
                    className="-mr-1 grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label="Dismiss notification"
                    onClick={handleDismissClick}
                >
                    <CloseGlyph />
                </button>
            ) : null}

            {notification.showProgress && notification.duration > 0 ? (
                <ToastProgress type={type} duration={notification.duration} paused={notification.paused} />
            ) : null}
        </li>
    );
}
