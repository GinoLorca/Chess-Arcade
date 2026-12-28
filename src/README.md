# Chess Arcade in small files

`index.html` is what ships, and it is built from the files here. **Edit these files, never index.html.**

1. Edit a file in `src/`.
2. `node tools/build.mjs --check` writes index.html (under a second) and checks the syntax; an error names the file and its line.
3. Test the built page as always (the kits read index.html, so build before a run).
4. Commit `src/` and `index.html` together. ship.sh and a push hook refuse a commit where the two differ.

**Finding things.** Search `src/js`, `src/css` and `src/html`, not index.html and not `src/data`. `node tools/where.mjs 59830` turns a line of the page into its file and line; `node tools/where.mjs js/train-it/run.js:12` the other way.

**A new feature** gets its own file and its own line in `parts.txt` ("file | how its first line begins"), at the place in the page where its code belongs. The order in `parts.txt` is the order in the page: never sort it.

**Style.** App code keeps its two-space indent, and a big table stays on one line in the page (Repertoire Lab's copy job and the kits look for both). No formatter.

**A tool that writes index.html** (Train it's and the plans' embedders, theme, sound and piece-set tools): commit `src/` first, run the tool on the page as it stands, then `node tools/split.mjs`. It writes only the files that changed and names them. Data files get their names from split: don't rename them. When a file that holds pictures or sounds is renamed, build names the old ones that nothing uses any more: `git rm` those.

**Two branches clash.** In a file of `src/`: settle it by hand. In index.html: `git checkout HEAD -- index.html`, then build. Never settle the page by hand.

**A branch from before the split.** Merge main into it (a real merge, never a squash), settle index.html as text (`git checkout -m -- index.html` brings the marks back), `node tools/split.mjs`, build, test, ship. Don't reset its page: that throws the branch's work away.

**Taking the split back**, in this order: remove `.git/hooks/pre-push`; put `~/ship-work/ship-before-split.sh` back as `ship.sh`; `git revert` the commit that added `src/`, and ship. index.html stays exactly as it was.

`bash tools/t_guard.sh` tests all of this on throwaway copies.
