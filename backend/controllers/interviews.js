import { eq, desc } from 'drizzle-orm';
import { db } from '../db.js';
import { mockInterviews, interviewMessages } from '../schema.js';

// @desc    Fetch past interviews for the User Dashboard
// @route   GET /api/interviews
export const getInterviewHistory = async (req, res) => {
  try {
    const history = await db.select({
      id: mockInterviews.id,
      role: mockInterviews.role,
      status: mockInterviews.status,
      score: mockInterviews.score,
      createdAt: mockInterviews.createdAt,
    })
    .from(mockInterviews)
    .where(eq(mockInterviews.userId, req.user.id))
    .orderBy(desc(mockInterviews.createdAt));
    
    res.status(200).json(history);
  } catch (error) {
    console.error('❌ Error fetching interview history:', error);
    res.status(500).json({ error: "Failed to fetch interview history" });
  }
};

// @desc    Get full transcript of a specific interview
// @route   GET /api/interviews/:id
export const getInterviewDetails = async (req, res) => {
  try {
    const { id } = req.params;

    const interview = await db.query.mockInterviews.findFirst({
      where: eq(mockInterviews.id, id),
      with: {
        messages: {
          orderBy: (messages, { asc }) => [asc(messages.createdAt)]
        }
      }
    });

    // Make sure it exists AND belongs to the logged-in user
    if (!interview || interview.userId !== req.user.id) {
      return res.status(403).json({ error: "Unauthorized access to this interview" });
    }

    res.status(200).json(interview);
  } catch (error) {
    console.error('❌ Error fetching interview details:', error);
    res.status(500).json({ error: "Failed to fetch interview details" });
  }
};