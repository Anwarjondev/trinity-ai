"use client"

import React, { useState } from "react"
import { useTheme } from "./ThemeProvider"

interface SidebarProps {
    onNewChat: () => void
    onSelectHistory: (id: string) => void
    onThemeToggle: () => void
    onUploadClick: () => void
    chatHistory: Array<{ id: string; title: string }>
    activeChat: string | null
}

const Sidebar: React.FC<SidebarProps> = ({
    onNewChat,
    onSelectHistory,
    onThemeToggle,
    onUploadClick,
    chatHistory,
    activeChat,
}) => {
    const { theme, toggleTheme } = useTheme()
    const [scrapeStatus, setScrapeStatus] = useState<"idle" | "loading" | "success" | "error">("idle")
    const [scrapeMsg, setScrapeMsg] = useState("")

    const handleThemeToggle = () => {
        toggleTheme()
        onThemeToggle()
    }

    const handleScrapeWebsite = async () => {
        if (scrapeStatus === "loading") return
        setScrapeStatus("loading")
        setScrapeMsg("Scraping mycosmetology.uz...")

        try {
            const response = await fetch("/api/scrape", { method: "POST" })
            const data = await response.json()

            if (response.ok && data.success) {
                setScrapeStatus("success")
                setScrapeMsg(`✓ Scraped! ${data.totalChunks} chunks saved.`)
            } else {
                setScrapeStatus("error")
                setScrapeMsg(data.error || "Scraping failed")
            }
        } catch {
            setScrapeStatus("error")
            setScrapeMsg("Network error during scrape")
        } finally {
            setTimeout(() => {
                setScrapeStatus("idle")
                setScrapeMsg("")
            }, 4000)
        }
    }

    return (
        <aside className="sidebar">
            <div className="sidebar-header">
                <span className="sidebar-logo">Trinity</span>
                <button className="new-chat-button" onClick={onNewChat} title="New chat">
                    ➕
                </button>
            </div>

            <div className="chat-history">
                {chatHistory.length > 0 ? (
                    chatHistory.map((item) => (
                        <button
                            key={item.id}
                            className={`history-item ${activeChat === item.id ? "active" : ""}`}
                            onClick={() => onSelectHistory(item.id)}
                            title={item.title}
                        >
                            {item.title}
                        </button>
                    ))
                ) : (
                    <p style={{ fontSize: "12px", color: "var(--text-tertiary)", margin: "8px 0" }}>
                        No history
                    </p>
                )}
            </div>

            <div className="sidebar-footer">
                <button
                    className="theme-toggle-button"
                    onClick={handleThemeToggle}
                    title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
                >
                    <span className="theme-toggle-icon">
                        {theme === "light" ? "🌙" : "☀️"}
                    </span>
                </button>

                <button className="upload-button" onClick={onUploadClick} title="Upload FAQ Document">
                    📤 Upload FAQ
                </button>

                <button
                    className="scrape-button"
                    onClick={handleScrapeWebsite}
                    disabled={scrapeStatus === "loading"}
                    title="Scrape mycosmetology.uz website into knowledge base"
                >
                    {scrapeStatus === "loading" ? "⏳ Scraping..." : "🌐 Sync Website"}
                </button>

                {scrapeMsg && (
                    <p
                        style={{
                            fontSize: "11px",
                            margin: "4px 0 0 0",
                            color:
                                scrapeStatus === "success"
                                    ? "var(--accent-color)"
                                    : scrapeStatus === "error"
                                    ? "#ef4444"
                                    : "var(--text-tertiary)",
                            lineHeight: 1.4,
                            wordBreak: "break-word",
                        }}
                    >
                        {scrapeMsg}
                    </p>
                )}
            </div>
        </aside>
    )
}

export default Sidebar
