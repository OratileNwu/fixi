type FixiLogoProps = {
    light?: boolean;
    compact?: boolean;
};

export default function FixiLogo({
    light = false,
    compact = false,
}: FixiLogoProps) {
    return (
        <div className={`fixi-logo ${light ? "fixi-logo-light" : ""}`}>
            <span className="fixi-logo-symbol" aria-hidden="true">
                <svg viewBox="0 0 40 40" fill="none">
                    <path
                        d="M9 31V13.5L20 7L31 13.5V31"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <path
                        d="M15 31V21H25V31"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                    <path
                        d="M25 17L28 20L34 13"
                        stroke="#D5AE61"
                        strokeWidth="2.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                </svg>
            </span>

            {!compact && (
                <span className="fixi-logo-word">
                    fixi<span>.</span>
                </span>
            )}
        </div>
    );
}