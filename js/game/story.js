// Every word in the game lives here. Want to change the story? This is the file.
export const STORY = {
  name: 'Wren Holloway', first: 'Wren', paper: 'The Harbor Ledger',
  journal: [
    { date: 'October 3', text: 'Day one in the Blackthorn house. Everyone in town told me not to come. That is usually where the story is.\n\nThe family vanished in 1961. Dinner was still warm on the table.\n\nI keep hearing someone walk upstairs. I went up. There is no one there. There is no dust on the floor, either.', size: 25 },
    { date: 'October 9', text: 'It is tall. So tall it has to fold itself to fit through the doors.\n\nIt hates my flashlight. It screams and it runs. But when my battery died, I could hear it smile.\n\nI know how that sounds.\n\nKEEP THE LIGHT ON.', draw: 'creature', size: 26 },
    { date: 'Day 41?', text: 'It learned our knock. Three knocks. The one we have used since I was little, so you would always know it was me.\n\nIt stands outside the door and it knocks and it WAITS.\n\nHiding my recorder in the library. The key is taped to this page. If you find it, please hurry.', draw: 'plan', blood: true, size: 25 },
    { date: 'October 6', text: 'Went back up to the balcony today. Every door up here is boarded shut.\n\nI looked at the nails. They were hammered in from this side.\n\nYou do not do that to keep someone out.\n\nI put my ear against this door. Something on the other side put its ear against mine.', draw: 'door', size: 26 },
  ],
  intro: {
    desk: [
      ['news', 'Three months ago, my daughter went into the Blackthorn mansion to write a story.', 5.0],
      ['poster', 'She never came out.', 3.4],
      ['letter', 'The police stopped looking after nine days.', 4.0],
      ['phone', null, 0],
    ],
    call: [['DETECTIVE', "Look, I'm sorry. I am. But people run off all the time.", 4.2], ['DETECTIVE', "We've got forty open cases. We're closing the file.", 4.0], ['YOU', 'Then I will find her myself.', 3.6]],
    outside: [['YOU', 'Hold on, Wren.', 3.2]], porch: ['YOU', 'Her car is still at the gate. Three months, and nobody even towed it.', 4.6],
    enter: ['YOU', "Wren? It's me.", 3.0], slam: ['YOU', 'No. No, no. Come on. Open!', 3.4],
  },
  clues: {
    badge: { title: 'Press badge', lines: [['YOU', "Wren's badge. She never took it off.", 3.6], ['YOU', 'Something clawed right through it.', 3.2]] },
    journal0: { title: 'Torn page, October 3', lines: [['WREN', 'I keep hearing someone walk upstairs. There is no one there.', 4.6], ['WREN', 'There is no dust on the floor, either.', 3.8]] },
    journal3: { title: 'Torn page, October 6', lines: [['WREN', 'The boards are nailed on from this side. You do not do that to keep someone out.', 5.2], ['WREN', 'I put my ear against this door. Something on the other side put its ear against mine.', 5.4]] },
    camera: { title: "Wren's camera", lines: [['YOU', "There's still a little power. Come on, show me.", 3.4], ['YOU', "That's the stairs. That's the front hall.", 3.2], ['YOU', 'What is that behind her?', 3.4]] },
    journal1: { title: 'Torn page, October 9', lines: [['WREN', 'It hates my flashlight. It screams and it runs.', 4.2], ['WREN', 'But when my battery died, I could hear it smile.', 4.6]] },
    journal2: { title: 'Torn page, day 41', lines: [['WREN', 'It learned our knock. It stands outside the door, and it waits.', 5.0], ['YOU', 'Day forty-one. She was alive on day forty-one.', 4.0], ['YOU', 'A key. The library.', 2.8]] },
    recorder: { title: "Wren's recorder", lines: [['RECORDING', "If anyone finds this, my name is Wren Holloway. I'm alive.", 4.8], ['RECORDING', "I'm under the house. It keeps me down here.", 4.2], ['RECORDING', 'It only leaves the basement open when it goes out to hunt.', 4.8], ['RECORDING', 'So if that door is open...', 3.0], ['RECORDING', '...then it is already behind you.', 3.4]] },
  },
  objectives: { start: 'Look for signs of Wren', more: 'Find what Wren left behind', balcony: 'Something is walking upstairs', nursery: 'Something is playing music. Follow it', library: 'Unlock the library', chase: 'RUN. Get to the basement', board: 'Board up the door' },
  hints: { battery: 'The battery is dying. Find another one', dead: 'Find a battery. Follow the hum', eyes: 'Shine the light on it', stairs: ['YOU', 'It is locked. All of it.', 2.4], locked: ['YOU', 'Locked.', 1.8], library: ['YOU', 'Locked. I need a key.', 2.4], basement: ['YOU', 'Bolted from the other side. Something is breathing down there.', 3.8], front: ['YOU', 'It will not move. There is no way out but through.', 3.4], nursery: ['YOU', 'Stuck. There is something against the door.', 2.8] },
  chase: [['YOU', 'The light. It is not stopping it!', 2.6], ['YOU', 'The dining room! Go, go!', 2.2], ['YOU', 'The basement. It is open!', 2.4]],
  end: { hammer: ['YOU', 'Boards. Nails. Hurry!', 2.0], quiet: ['YOU', 'It stopped.', 2.6], call: ['YOU', 'Wren?', 2.4], knockBack: 'Knock three times', after: ['YOU', "That's her. That's our knock.", 3.4], twist: ['YOU', '...that one came from behind me.', 4.0] },
  deaths: ['It never left the room.', 'You let the light go out.', 'It was behind you the whole time.', 'Wren heard you scream.', 'It is still smiling.'],
};
