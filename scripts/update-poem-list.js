#!/usr/bin/env node

// Regenerates poems/list.json: one entry of metadata per poem, so the
// index page can show every card from a single request.

const fs = require('fs');
const path = require('path');
const PoemParser = require('../PoemParser.js');

const POEMS_DIR = path.join(__dirname, '..', 'poems');
const OUTPUT_FILE = path.join(POEMS_DIR, 'list.json');

function generatePoemList() {
    const files = fs.readdirSync(POEMS_DIR)
        .filter(file => file.endsWith('.txt'))
        .filter(file => !file.startsWith('_')); // Exclude files like _testing.txt

    console.log(`Found ${files.length} poem files`);

    const poems = [];
    let invalidCount = 0;

    for (const file of files) {
        const text = fs.readFileSync(path.join(POEMS_DIR, file), 'utf8');

        const { isValid, errors } = PoemParser.validate(text);
        if (!isValid) {
            invalidCount++;
            console.warn(`Warning: ${file}: ${errors.join('; ')}`);
        }

        try {
            const { filename, title, author, lineCount, preview } = PoemParser.parse(text, file);
            poems.push({ filename, title, author, lineCount, preview });
        } catch (error) {
            console.error(`Skipping ${file}: ${error.message}`);
        }
    }

    poems.sort((a, b) => a.title.localeCompare(b.title));

    fs.writeFileSync(OUTPUT_FILE, JSON.stringify(poems, null, 2) + '\n');

    console.log(`Generated ${path.relative(process.cwd(), OUTPUT_FILE)} with ${poems.length} poems`);
    if (invalidCount > 0) {
        console.log(`${invalidCount} file(s) don't follow the expected format`);
    }

    return poems;
}

if (require.main === module) {
    generatePoemList();
}

module.exports = { generatePoemList };
