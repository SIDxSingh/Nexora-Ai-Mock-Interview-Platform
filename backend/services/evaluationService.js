import { GoogleGenerativeAI } from '@google/generative-ai';
import { eq, asc } from 'drizzle-orm';
import { db } from '../db.js';
import { mockInterviews, interviewMessages } from '../schema.js';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

/**
 * Compiles a completed interview transcript, runs AI evaluation, 
 * and updates the database record with scores and comprehensive feedback.
 * @param {string} interviewId - The UUID/ID of the target MockInterview record.
 */
export const evaluateInterviewSession = async (interviewId) => {
    try {
        console.log(`📊 Starting AI evaluation for interview session: ${interviewId}`);

        // 1. Fetch the interview details along with all associated messages
        const interview = await db.query.mockInterviews.findFirst({
            where: eq(mockInterviews.id, interviewId),
            with: {
                messages: {
                    orderBy: (messages, { asc: ascFn }) => [ascFn(messages.createdAt)]
                }
            }
        });

        if (!interview || interview.messages.length === 0) {
            console.warn(`⚠️ Evaluation skipped: No messages found for session ${interviewId}`);
            return;
        }

        // 2. Format the messages into a clean text transcript for the AI evaluator
        const formattedTranscript = interview.messages
            .map(msg => `${msg.sender}: ${msg.text}`)
            .join('\n');

        // 3. Initialize the Gemini Model specifically tuned for grading
        const model = genAI.getGenerativeModel({
            model: 'gemini-3.5-flash',
            generationConfig: {
                responseMimeType: 'application/json' // Force a clean JSON response structural object
            },
            systemInstruction: `
                You are an expert technical hiring manager and engineering lead. 
                Analyze the provided transcript of a technical mock interview for the role of a ${interview.role}.
                
                Provide an objective assessment containing:
                1. An overall score from 0 to 100.
                2. Key technical strengths identified.
                3. Clear areas for improvement.
                4. A concise text summary of actionable feedback.

                You MUST respond strictly in the following JSON format:
                {
                    "score": number,
                    "strengths": ["strength1", "strength2"],
                    "improvements": ["improvement1", "improvement2"],
                    "summary": "string text summary"
                }
            `
        });

        const prompt = `Analyze this mock interview transcript:\n\n${formattedTranscript}`;
        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        
        // 4. Parse structured feedback data
        const evaluationData = JSON.parse(responseText);

        // 5. Commit metrics to PostgreSQL
        // Combining strengths, improvements, and summary into a cohesive feedback block
        const detailedFeedbackText = `
### Summary
${evaluationData.summary}

### Key Strengths
${evaluationData.strengths.map(s => `- ${s}`).join('\n')}

### Areas for Improvement
${evaluationData.improvements.map(i => `- ${i}`).join('\n')}
        `.trim();

        await db.update(mockInterviews)
            .set({
                score: evaluationData.score,
                feedback: detailedFeedbackText,
                status: 'COMPLETED' // Hardens the status setting
            })
            .where(eq(mockInterviews.id, interviewId));

        console.log(`✅ Evaluation complete for session ${interviewId}. Assigned Score: ${evaluationData.score}`);

    } catch (error) {
        console.error(`❌ Failed to run automated evaluation for session ${interviewId}:`, error);
        // Graceful fallback to prevent frontend hanging on network limitations
        try {
            const interview = await db.query.mockInterviews.findFirst({
                where: eq(mockInterviews.id, interviewId),
                with: {
                    messages: {
                        orderBy: (messages, { asc: ascFn }) => [ascFn(messages.createdAt)]
                    }
                }
            });

            if (!interview || interview.messages.length === 0) {
                console.warn(`⚠️ Evaluation skipped: No messages found for session ${interviewId}`);
                return;
            }

            const candidateMessages = interview.messages.filter(msg => msg.sender === 'USER');
            const substantiveMessages = candidateMessages.filter(msg => {
                const text = msg.text.toLowerCase().trim();
                if (text.length < 15) return false;
                if (
                    text.includes("next question") || 
                    text.includes("ready to start") || 
                    text.includes("hello") || 
                    text.includes("mock interview") ||
                    text.includes("hi, i am ready") ||
                    text.includes("hi ready")
                ) return false;
                return true;
            });

            if (substantiveMessages.length === 0) {
                const zeroFeedbackText = `
### Summary
No technical answers were provided during this session. The mock interview was completed without candidate responses.

### Key Strengths
- None identified (no response data)

### Areas for Improvement
- Please speak or type your answers to the technical questions to receive a performance evaluation.
                `.trim();

                await db.update(mockInterviews)
                    .set({
                        score: 0,
                        feedback: zeroFeedbackText,
                        status: 'COMPLETED'
                    })
                    .where(eq(mockInterviews.id, interviewId));
                console.log(`✅ Completed evaluation with 0 score (no responses) for session ${interviewId}`);
                return;
            }

            // Keyword analysis fallback
            let score = 0; // Starts at 0, exact points earned from answers only
            const strengths = [];
            const improvements = [];
            const combinedText = substantiveMessages.map(m => m.text.toLowerCase()).join(' ');

            // Check Q1: LRU Cache keywords
            const q1Matches = ["doubly linked list", "hash map", "hashmap", "lru", "constant time", "o(1)", "pointer"];
            const q1Hits = q1Matches.filter(word => combinedText.includes(word));
            if (q1Hits.length > 0) {
                score += q1Hits.length * 7;
                strengths.push("Demonstrated understanding of LRU Cache using linked lists/hashmaps.");
            } else {
                improvements.push("Review cache replacement policies and constant-time operations for LRU.");
            }

            // Check Q2: Distributed Rate Limiter keywords
            const q2Matches = ["token bucket", "leaky bucket", "redis", "sliding window", "limiter", "rate limit"];
            const q2Hits = q2Matches.filter(word => combinedText.includes(word));
            if (q2Hits.length > 0) {
                score += q2Hits.length * 7;
                strengths.push("Correctly identified rate-limiting algorithms like Token Bucket or Leaky Bucket.");
            } else {
                improvements.push("Brush up on distributed rate-limiting architectures (e.g. Redis sliding windows).");
            }

            // Check Q3: SQL vs NoSQL keywords
            const q3Matches = ["consistency", "availability", "replication", "cassandra", "nosql", "sql", "partition"];
            const q3Hits = q3Matches.filter(word => combinedText.includes(word));
            if (q3Hits.length > 0) {
                score += q3Hits.length * 7;
                strengths.push("Clear understanding of SQL read replicas and NoSQL Cassandra tradeoffs.");
            } else {
                improvements.push("Study database replication, CAP theorem, and partition tradeoffs.");
            }

            // Check Q4: Optimistic vs Pessimistic locking keywords
            const q4Matches = ["lock", "version", "timestamp", "collision", "pessimistic", "optimistic", "database"];
            const q4Hits = q4Matches.filter(word => combinedText.includes(word));
            if (q4Hits.length > 0) {
                score += q4Hits.length * 7;
                strengths.push("Explained database concurrency mechanisms (optimistic vs pessimistic locking).");
            } else {
                improvements.push("Deepen database transaction locking models and conflict resolution.");
            }

            score = Math.min(score, 95);

            const fallbackFeedbackText = `
### Summary
The candidate participated in the mock interview and answered technical prompts. Evaluation parsed technical keyword accuracy due to AI API key constraints.

### Key Strengths
${strengths.length > 0 ? strengths.map(s => `- ${s}`).join('\n') : "- Demonstrated basic communication"}

### Areas for Improvement
${improvements.length > 0 ? improvements.map(i => `- ${i}`).join('\n') : "- Continue practicing advanced system design tradeoffs"}
            `.trim();

            await db.update(mockInterviews)
                .set({
                    score: score,
                    feedback: fallbackFeedbackText,
                    status: 'COMPLETED'
                })
                .where(eq(mockInterviews.id, interviewId));
            console.log(`✅ Dynamic fallback evaluation complete for session ${interviewId}. Assigned Score: ${score}`);
        } catch (fallbackError) {
            console.error(`❌ Failed to write fallback evaluation:`, fallbackError);
        }
    }
};