import { NextRequest, NextResponse } from "next/server"
import { getAstraCollection, createAstraCollection } from "@/lib/astra"
import { createEmbedding } from "@/lib/openai"
import { splitText } from "@/lib/splitter"

const COLLECTION_NAME = process.env.ASTRA_DB_COLLECTION || "trinity_cosmetology"

const COSMETOLOGY_URLS = [
    "https://mycosmetology.uz/",
    "https://mycosmetology.uz/about",
    "https://mycosmetology.uz/services",
    "https://mycosmetology.uz/courses",
    "https://mycosmetology.uz/contacts",
]

function extractTextFromHtml(html: string): string {
    // Remove script and style tags and their content
    let text = html
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
        .replace(/<head[^>]*>[\s\S]*?<\/head>/gi, " ")
        .replace(/<!--[\s\S]*?-->/g, " ")
        // Replace block-level tags with newlines
        .replace(/<\/?(p|div|section|article|header|footer|h[1-6]|li|tr|td|th|br|hr)[^>]*>/gi, "\n")
        // Remove all remaining HTML tags
        .replace(/<[^>]+>/g, " ")
        // Decode common HTML entities
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&#39;/g, "'")
        .replace(/&nbsp;/g, " ")
        // Clean up whitespace
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim()

    return text
}

async function scrapeUrl(url: string): Promise<string> {
    try {
        const response = await fetch(url, {
            headers: {
                "User-Agent":
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                "Accept-Language": "en-US,en;q=0.5,ru;q=0.3,uz;q=0.2",
            },
            signal: AbortSignal.timeout(15000),
        })

        if (!response.ok) {
            console.warn(`Failed to fetch ${url}: ${response.status}`)
            return ""
        }

        const html = await response.text()
        return extractTextFromHtml(html)
    } catch (error) {
        console.warn(`Error scraping ${url}:`, error)
        return ""
    }
}

export async function POST(req: NextRequest) {
    try {
        // Ensure collection exists
        await createAstraCollection(COLLECTION_NAME)
        const collection = await getAstraCollection(COLLECTION_NAME)

        const results: { url: string; chunks: number; status: string }[] = []
        let totalChunks = 0

        for (const url of COSMETOLOGY_URLS) {
            try {
                console.log(`Scraping: ${url}`)
                const text = await scrapeUrl(url)

                if (!text || text.length < 50) {
                    results.push({ url, chunks: 0, status: "skipped (no content)" })
                    continue
                }

                const chunks = await splitText(text)
                let savedChunks = 0

                for (let i = 0; i < chunks.length; i++) {
                    const chunk = chunks[i].trim()
                    if (chunk.length < 20) continue

                    try {
                        const embedding = await createEmbedding(chunk)
                        await collection.insertOne({
                            text: chunk,
                            $vector: embedding,
                            source: url,
                            scrapedAt: new Date().toISOString(),
                            chunkIndex: i,
                        })
                        savedChunks++
                    } catch (err) {
                        console.error(`Failed to save chunk ${i} from ${url}:`, err)
                    }
                }

                totalChunks += savedChunks
                results.push({ url, chunks: savedChunks, status: "success" })
            } catch (error) {
                console.error(`Failed to process ${url}:`, error)
                results.push({ url, chunks: 0, status: "error" })
            }
        }

        return NextResponse.json({
            success: true,
            message: `Scraped ${COSMETOLOGY_URLS.length} pages, saved ${totalChunks} chunks`,
            totalChunks,
            results,
        })
    } catch (error: any) {
        console.error("Scrape API error:", error)
        return NextResponse.json({ error: "Failed to scrape website", details: error.message }, { status: 500 })
    }
}

export async function GET() {
    return NextResponse.json({
        message: "POST to this endpoint to scrape mycosmetology.uz and seed the database",
        urls: COSMETOLOGY_URLS,
    })
}
