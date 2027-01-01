import { screen, viewValues } from "@/model";

const IntegrationLogo = screen(function IntegrationLogoController(ctx) {
  const inputProps = ctx.inputs<{ name: string }>();
  const bindings = {};
  return ($slots) => {
    const { name } = inputProps;
    return (
      <>
        <svg viewBox="0 0 32 32" aria-hidden="true" className="size-7">
          {name === "Google" ? (
            <g fill="none" strokeWidth="5.5">
              <path d="M25 7A13 13 0 0 0 4 10" stroke="#ea4335" />
              <path d="M4 10Q1 16 4 22" stroke="#fbbc05" />
              <path d="M4 22A13 13 0 0 0 25 25" stroke="#34a853" />
              <path d="M25 25Q29 21 29 16H16" stroke="#4285f4" />
            </g>
          ) : name === "Google Analytics" ? (
            <g fill="#ff9100">
              <circle cx="6" cy="26" r="4" fill="#f57000" />
              <rect x="12" y="11" width="8" height="19" rx="4" />
              <rect x="22" y="1" width="8" height="29" rx="4" />
            </g>
          ) : name === "Google Tag Manager" ? (
            <g>
              <path d="M16 0L32 16L16 32L0 16Z" fill="#73afff" />
              <path d="M10 6L20 16L10 26L0 16Z" fill="#0767fa" />
              <path d="M16 10L22 16L16 22L10 16Z" fill="white" />
              <path d="M5 16L16 27" stroke="#2152d6" strokeWidth="8" strokeLinecap="round" />
            </g>
          ) : name === "Matomo" ? (
            <g strokeLinecap="round" strokeWidth="9">
              <path d="M4 21L11 11" stroke="#0db1df" />
              <path d="M28 21L21 11" stroke="#94c83e" />
              <path d="M15 21L21 11" stroke="#ff881f" />
              <path d="M16 21L10 11" stroke="#28449d" />
            </g>
          ) : name === "SendGrid" ? (
            <g>
              <path fill="#42c7f5" d="M1 14H18V31H1ZM14 1H31V18H14Z" />
              <path fill="#0088ea" d="M1 22H10V31H1ZM22 1H31V10H22ZM10 10H22V22H10Z" />
              <path fill="#1665be" d="M14 10H22V18H14Z" />
            </g>
          ) : name === "PayPal" ? (
            <g>
              <path fill="#019afa" d="M12 8H24C34 8 30 24 20 24H16L15 31H8Z" />
              <path fill="#0434ae" d="M6 2H20C30 2 26 19 16 19H11L10 27H2Z" />
              <path fill="#001675" d="M12 8H25Q24 19 15 19H10Z" />
            </g>
          ) : name === "Cloudflare" ? (
            <g fill="#ff7b00">
              <path d="M0 24Q0 19 5 19Q5 12 11 14A9 9 0 0 1 28 16Q32 16 32 24Z" />
              <path d="M5 21H23L26 15" fill="none" stroke="white" />
            </g>
          ) : name === "reCAPTCHA" ? (
            <g>
              <path fill="#2048f4" d="M16 2Q22 2 27 7L31 3V16H18L22 12Q20 9 16 9Z" />
              <path fill="#3186ff" d="M1 16Q1 9 7 5L4 1H17V14L13 10Q9 11 9 16Z" />
              <path fill="#b9bbc7" d="M1 16H14L10 20Q16 27 23 19L29 25Q18 36 6 26L1 30Z" />
            </g>
          ) : name === "Mailchimp" ? (
            <g>
              <rect width="32" height="32" rx="5" fill="#ffe01b" />
              <g stroke="#141414" strokeWidth="2">
                <ellipse cx="12" cy="10" rx="12" ry="5" transform="rotate(-38 12 10)" fill="none" />
                <circle cx="16" cy="16" r="10" />
                <circle cx="7" cy="19" r="4" fill="#ffe01b" />
                <path d="M15 11Q22 6 22 16Q31 19 24 25Q14 31 12 21Z" fill="#ffe01b" />
                <path d="M15 20Q20 24 26 19M18 14V16" fill="none" />
              </g>
            </g>
          ) : name === "GitHub" ? (
            <g>
              <circle cx="16" cy="16" r="15" />
              <path
                fill="white"
                d="M8 11L8 6L13 9H19L24 6V11Q30 20 19 23L20 31H12V27Q8 28 6 23Q10 26 12 24L13 23Q2 21 8 11Z"
              />
            </g>
          ) : (
            <g>
              <rect
                width="32"
                height="32"
                rx={name === "Stripe" ? 5 : 16}
                fill={
                  name === "Stripe"
                    ? "#6230ff"
                    : name === "Brevo (Sendinblue)"
                      ? "#00a67e"
                      : name === "X (Twitter)"
                        ? "#515362"
                        : name === "LinkedIn"
                          ? "#007bea"
                          : "#0866ff"
                }
              />
              <text
                x="16"
                y={name === "Facebook" ? 31 : 24}
                fill="white"
                textAnchor="middle"
                fontFamily="Arial,sans-serif"
                fontWeight="bold"
                fontSize={name === "LinkedIn" ? 21 : name === "Facebook" ? 33 : 24}
              >
                {name === "LinkedIn"
                  ? "in"
                  : name === "X (Twitter)"
                    ? "𝕏"
                    : name === "Facebook"
                      ? "f"
                      : name === "Stripe"
                        ? "S"
                        : "B"}
              </text>
            </g>
          )}
        </svg>
      </>
    );
  };
});
export default IntegrationLogo;
