import type { Metadata } from "next"
import "./global.css"
import { ThemeProvider } from "./components/ThemeProvider"

export const metadata: Metadata = {
    title: "Trinity Cosmetology",
    description: "Your AI expert for all cosmetology questions!",
}

const RootLayout = ({ children }: { children: React.ReactNode }) => {
    return (
        <html lang="en" suppressHydrationWarning>
            <body suppressHydrationWarning>
                <ThemeProvider>
                    {children}
                </ThemeProvider>
            </body>
        </html>
    )
}

export default RootLayout