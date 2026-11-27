/* ============================================================================
   InnoHack ’27 Bingo: the 24 squares and the score rubric
   ----------------------------------------------------------------------------
   ⚠ Never reorder, add or remove squares once draws open.
   A team's square is worked out from the moment its draw was recorded:
   (drawnAt in milliseconds) % 24 → index into SQUARES. Change the order and
   every team's constraint changes with it. Fixing wording is fine.

   Each square has:
     title  what fits on the bingo card (keep it to about three words)
     card   optional: the title with soft hyphens (­) for narrow phone cards
     rule   what the team must build in
     proof  what the judges check at review ("Show it")
   ============================================================================ */
window.BINGO = (() => {
  'use strict';

  const COLUMNS = [
    { letter: 'B', name: 'Bare bones', tag: 'Do more with less' },
    { letter: 'I', name: 'Interface', tag: 'Change how people use it' },
    { letter: 'N', name: 'Nobody left out', tag: 'Design for someone new' },
    { letter: 'G', name: 'Grounded', tag: 'Prove it’s real' },
    { letter: 'O', name: 'On stage', tag: 'Survive the demo' }
  ];

  // Order matters (see the warning above). N3 is the free space, so the N column is N1, N2, N4, N5.
  const SQUARES = [
    // B: Bare bones
    { code: 'B1', title: 'Works offline',
      rule: 'The main feature works with no internet connection at all.',
      proof: 'Judges switch off Wi-Fi and mobile data during your demo, and the main task still works.' },
    { code: 'B2', title: 'One button',
      rule: 'The whole product is driven by a single control: one physical button or one tap target on screen.',
      proof: 'Run the full main task in your demo using only that one control.' },
    { code: 'B3', title: '3 libraries max',
      rule: 'Use no more than three external libraries, packages or SDKs. The language’s own standard library doesn’t count.',
      proof: 'Open your package file, requirements list or #include lines for the judges.' },
    { code: 'B4', title: 'Slow-net ready',
      rule: 'It stays usable on a slow, 2G-level connection, or sends its data over SMS, LoRa or Bluetooth instead.',
      proof: 'Judges throttle your connection to “Slow 3G” in the browser, or you show the low-bandwidth link working.' },
    { code: 'B5', title: 'Under ₹500',
      rule: 'It costs under ₹500 per unit to build, or under ₹500 a month to run for 1,000 users.',
      proof: 'A one-page bill of materials or hosting estimate the judges can check.' },

    // I: Interface
    { code: 'I1', title: 'No typing',
      rule: 'Users never type. Input comes from voice, camera, gestures, buttons or sensors.',
      proof: 'Complete the main task in your demo without touching a keyboard.' },
    { code: 'I2', title: '3 taps max',
      rule: 'The main task takes three taps, clicks or presses or fewer, from opening it to done.',
      proof: 'Judges count the taps during your demo.' },
    { code: 'I3', title: 'No screen',
      rule: 'It talks back without a display: sound, light, vibration, print or a phone call.',
      proof: 'Cover or switch off every screen; the user can still finish the main task.' },
    { code: 'I4', title: 'No app needed',
      rule: 'People reach it without installing anything: SMS, a phone call, WhatsApp, or a QR code that opens in any browser.',
      proof: 'A judge uses it from their own phone during the demo.' },
    { code: 'I5', title: 'Multiplayer', card: 'Multi­player',
      rule: 'Two or more people use it at the same time, and each sees the others’ actions live.',
      proof: 'Two judges use it at once on separate devices.' },

    // N: Nobody left out
    { code: 'N1', title: 'Local language', card: 'Local lan­guage',
      rule: 'Fully usable in an Indian language other than English, from the first screen or prompt to the last.',
      proof: 'Switch to that language and run the main task.' },
    { code: 'N2', title: 'No reading needed',
      rule: 'Someone who can’t read can still use it: icons, pictures, colour and audio carry the whole flow.',
      proof: 'Show the main task with every text label hidden, or in a script the judge can’t read.' },
    { code: 'N4', title: 'Eyes closed',
      rule: 'A blind user can finish the main task, using a screen reader, audio or touch.',
      proof: 'A judge tries the main task with their eyes closed or a screen reader on.' },
    { code: 'N5', title: 'Built for 60+',
      rule: 'Designed for users over 60: big targets, plain words, and mistakes that are easy to undo.',
      proof: 'Point to three design choices you made for older users and explain each one.' },

    // G: Grounded
    { code: 'G1', title: 'Open data',
      rule: 'Uses at least one public open dataset, such as data.gov.in, ISRO Bhuvan or a city open-data portal.',
      proof: 'Name the dataset and show where it enters your product.' },
    { code: 'G2', title: 'Real user',
      rule: 'Talk to at least one real target user during the hackathon, and change something because of what they said.',
      proof: 'Their quote, voice note or video, and the change it led to.' },
    { code: 'G3', title: 'Under 1 second',
      rule: 'It responds to live data or a sensor reading in under one second.',
      proof: 'Trigger the input in front of the judges and let them watch the response.' },
    { code: 'G4', title: 'Impact counter',
      rule: 'It measures its own impact and shows it live: time, money, energy, water or waste saved.',
      proof: 'The counter moves during your demo, and you explain how it is calculated.' },
    { code: 'G5', title: 'Explain why',
      rule: 'Every decision, alert or recommendation it makes comes with a plain one-line reason.',
      proof: 'Judges pick any output and ask “why?”; the product answers.' },

    // O: On stage
    { code: 'O1', title: 'No slides',
      rule: 'Pitch with a live demo only. No slide deck at any review.',
      proof: 'Judges note it at each review.' },
    { code: 'O2', title: 'Stranger test',
      rule: 'A first-time user finishes the main task within 60 seconds, with no help from your team.',
      proof: 'A judge or passer-by tries it cold while your team stays silent.' },
    { code: 'O3', title: 'Pull the plug',
      rule: 'Kill it mid-task (unplug it, close the app or reset the board) and it recovers without losing data.',
      proof: 'Judges pull the plug during your demo.' },
    { code: 'O4', title: 'Open source',
      rule: 'A public repository with an open licence and a README a stranger can follow to run it in five minutes.',
      proof: 'Share the repo link; a judge reads the README.' },
    { code: 'O5', title: 'Private by design',
      rule: 'No personal data leaves the user’s device, or it is encrypted before it does.',
      proof: 'Walk the judges through your data flow and show the network requests.' }
  ];

  // The Bingo score. Edit the levels to match the final judging sheet.
  const RUBRIC = {
    weight: 10, // percent of the final score
    levels: [
      { label: 'Met in full and shown live', marks: 10, tone: 'green' },
      { label: 'Partly met', marks: 5, tone: 'amber' },
      { label: 'Not attempted or not shown', marks: 0, tone: 'grey' }
    ]
  };

  const N = SQUARES.length;
  SQUARES.forEach((s, i) => { s.index = i; s.col = 'BINGO'.indexOf(s.code[0]); s.letter = s.code[0]; });

  // The draw: the millisecond the draw was recorded picks the square.
  const squareFor = ms => SQUARES[((Math.floor(Number(ms)) % N) + N) % N];

  // Card layout: rows × columns, with the free space in the middle.
  const layout = () => {
    const rows = [[], [], [], [], []];
    COLUMNS.forEach((c, ci) => {
      const inCol = SQUARES.filter(s => s.col === ci);
      let k = 0;
      for (let r = 0; r < 5; r++) rows[r][ci] = (ci === 2 && r === 2) ? null : inCol[k++];
    });
    return rows;
  };

  return { COLUMNS, SQUARES, RUBRIC, squareFor, layout };
})();
