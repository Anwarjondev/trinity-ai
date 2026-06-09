import { getAstraCollection } from "@/lib/astra"
import { createEmbedding, generateChatResponse } from "@/lib/openai"
import { NextRequest, NextResponse } from "next/server"

const COLLECTION_NAME = process.env.ASTRA_DB_COLLECTION || "trinity_cosmetology"

export async function POST(req: NextRequest) {
    try {
        const { messages } = await req.json()
        const latestMessage = messages[messages.length - 1]?.content

        if (!latestMessage) {
            return NextResponse.json({ error: "No message provided" }, { status: 400 })
        }

        // Get embedding for the latest message
        const embedding = await createEmbedding(latestMessage)

        // Search Astra DB for relevant context
        let docContext = ""
        try {
            const collection = await getAstraCollection(COLLECTION_NAME)
            const cursor = collection.find(null, {
                sort: {
                    $vector: embedding,
                },
                limit: 10,
            })
            const documents = await cursor.toArray()
            const docsMap = documents?.map((doc: any) => doc.text)
            docContext = JSON.stringify(docsMap)
        } catch (error) {
            console.log("Error querying database:", error)
            docContext = ""
        }

        // Build system prompt
        const systemPrompt = {
            role: "system" as const,
            content: `You are a knowledgeable assistant for Trinity Cosmetology (mycosmetology.uz). 
You help users learn about the cosmetology school's services, courses, prices, instructors, schedule, and beauty treatments.
Answer questions using the provided context from the website. If the context contains relevant info, use it directly.
If context is insufficient, use your general cosmetology expertise. Keep responses clear and helpful.
Format using markdown where appropriate. Be warm and professional.

WEBSITE CONTEXT FROM MYCOSMETOLOGY.UZ:
${docContext || "No website data loaded yet. The user can use the 'Sync Website' button in the sidebar to load website data."}

USER QUESTION: ${latestMessage}`,
        }

        // Generate response with streaming
        const response = await generateChatResponse([systemPrompt, ...messages])

        const stream = new ReadableStream({
            async start(controller) {
                for await (const chunk of response) {
                    const text = chunk.choices[0]?.delta?.content || ""
                    if (text) {
                        controller.enqueue(new TextEncoder().encode(text))
                    }
                }
                controller.close()
            },
        })

        return new Response(stream, {
            headers: {
                "Content-Type": "text/event-stream",
                "Cache-Control": "no-cache",
                "Connection": "keep-alive",
            },
        })
    } catch (error) {
        console.error("Chat API error:", error)
        return NextResponse.json(
            { error: "Failed to process chat request" },
            { status: 500 }
        )
    }
}