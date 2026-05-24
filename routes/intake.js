'use strict';
const express = require('express');
const path    = require('path');
const db      = require('../db');
const router  = express.Router();

// Serve the intake form
router.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Handle form submission
router.post('/submit', (req, res) => {
  try {
    const b = req.body;

    // Collect multi-value checkboxes
    const toJSON = (val) => {
      if (!val) return '[]';
      return JSON.stringify(Array.isArray(val) ? val : [val]);
    };

    const stmt = db.prepare(`
      INSERT INTO submissions (
        first_name, last_name, email, phone, age, location, occupation, relationship, referral,
        purpose_rating, clarity_rating, practices, spiritual_challenge, spiritual_goal,
        weight, height, body_goal, health_rating, exercise_days, sleep, health_focus, medical_notes,
        financial_status, income_source, wealth_rating, wealth_focus, financial_goal, financial_vision,
        coach_style, session_format, availability, main_reason, success_vision, commitment_rating
      ) VALUES (
        @firstName, @lastName, @email, @phone, @age, @location, @occupation, @relationship, @referral,
        @purposeRating, @clarityRating, @practices, @spiritualChallenge, @spiritualGoal,
        @weight, @height, @bodyGoal, @healthRating, @exerciseDays, @sleep, @healthFocus, @medicalNotes,
        @financialStatus, @incomeSource, @wealthRating, @wealthFocus, @financialGoal, @financialVision,
        @coachStyle, @sessionFormat, @availability, @mainReason, @successVision, @commitmentRating
      )
    `);

    stmt.run({
      firstName: b.firstName || '',
      lastName:  b.lastName  || '',
      email:     b.email     || '',
      phone:     b.phone     || '',
      age:       parseInt(b.age) || null,
      location:  b.location  || '',
      occupation: b.occupation || '',
      relationship: b.relationship || '',
      referral:  b.referral  || '',

      purposeRating: parseInt(b.purposeRating) || 5,
      clarityRating: parseInt(b.clarityRating) || 5,
      practices:     toJSON(b.practices),
      spiritualChallenge: b.spiritualChallenge || '',
      spiritualGoal: b.spiritualGoal || '',

      weight:     b.weight    || '',
      height:     b.height    || '',
      bodyGoal:   b.bodyGoal  || '',
      healthRating: parseInt(b.healthRating) || 5,
      exerciseDays: b.exerciseDays || '',
      sleep:      b.sleep     || '',
      healthFocus: toJSON(b.healthFocus),
      medicalNotes: b.medicalNotes || '',

      financialStatus: b.financialStatus || '',
      incomeSource:    b.incomeSource    || '',
      wealthRating:    parseInt(b.wealthRating) || 5,
      wealthFocus:     toJSON(b.wealthFocus),
      financialGoal:   b.financialGoal   || '',
      financialVision: b.financialVision || '',

      coachStyle:    b.coachStyle    || '',
      sessionFormat: b.sessionFormat || '',
      availability:  b.availability  || '',
      mainReason:    b.mainReason    || '',
      successVision: b.successVision || '',
      commitmentRating: parseInt(b.commitmentRating) || 7
    });

    res.json({ ok: true });
  } catch (err) {
    console.error('Submission error:', err);
    res.status(500).json({ ok: false, error: 'Server error. Please try again.' });
  }
});

module.exports = router;
