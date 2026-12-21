import "@fontsource-variable/manrope";
import "@fontsource/noto-sans-armenian/400.css";
import "@fontsource/noto-sans-armenian/500.css";
import "@fontsource/noto-sans-armenian/600.css";
import "@fontsource/noto-sans-armenian/700.css";
import "@fontsource/noto-sans-armenian/800.css";
import "./style.css";

export const metadata = {
  metadataBase: new URL("https://siteon.am"),
  title: "siteon.am — Վեբկայքեր փոքր բիզնեսի համար",
  description: "Պատրաստում ենք ձեր կայքը 2 օրում, միացնում ենք Google-ին ու Google Maps-ին և հավաքում ենք հայտերը մեկ տեղում։",
};

export default function Layout({ children }) {
  return <html lang="hy"><body>{children}</body></html>;
}
