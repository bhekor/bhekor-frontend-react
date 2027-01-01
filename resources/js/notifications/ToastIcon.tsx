/** @jsxImportSource react */
/**
 * React icon adapter. Branble's Vue app uses `lucide-vue-next`; this adapter
 * mirrors the same lucide glyphs with inline SVG so the React integration
 * needs no extra icon dependency. Colour mapping is shared with Vue.
 */
import type { NotificationType } from '@core/notifications/types';
import { iconColorClasses } from '@core/notifications/ui/classes';

interface ToastIconProps {
    type: NotificationType;
}

function Glyph({ type }: ToastIconProps) {
    switch (type) {
        case 'success':
            return (
                <>
                    <circle cx="12" cy="12" r="10" />
                    <path d="m9 12 2 2 4-4" />
                </>
            );
        case 'error':
            return (
                <>
                    <circle cx="12" cy="12" r="10" />
                    <path d="m15 9-6 6" />
                    <path d="m9 9 6 6" />
                </>
            );
        case 'warning':
            return (
                <>
                    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
                    <path d="M12 9v4" />
                    <path d="M12 17h.01" />
                </>
            );
        default:
            return (
                <>
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 16v-4" />
                    <path d="M12 8h.01" />
                </>
            );
    }
}

/** Status icon for a notification type. */
export function ToastIcon({ type }: ToastIconProps) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`mt-0.5 size-5 shrink-0 ${iconColorClasses[type]}`}
            aria-hidden="true"
        >
            <Glyph type={type} />
        </svg>
    );
}
