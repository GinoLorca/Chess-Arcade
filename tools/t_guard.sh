#!/bin/bash
# The guard's own test, on throwaway repos: bash tools/t_guard.sh [folder]. About a minute. Every run makes a new folder, with spaces in
# its name as the main checkout has, in the folder you name or the Mac's temp folder; it deletes nothing.
HERE="$(cd "$(dirname "$0")/.." && pwd)"; W="${1:-${TMPDIR:-/tmp}}/guard test $(date +%H%M%S)"; R="$W/the repo"
mkdir -p "$R" && cd "$R" || exit 1
git init -q -b main . && git config user.name t && git config user.email t@example.com
g(){ git "$@" >/dev/null 2>&1; }; T="nice -n 10 node tools"; ok(){ [ "$2" = "$3" ] && echo "ok   $1" || echo "FAIL $1: got [$2] want [$3]"; }; rc(){ "$@" >"$W/out.txt" 2>&1; echo $?; }
cp "$HERE/index.html" index.html; printf '.page-state.json\n.page-map.json\nchess-arcade-site.zip\n' > .gitignore; g add .; g commit -m before; OLD=$(git rev-parse HEAD)
g branch oldwork
mkdir -p tools src; cp "$HERE"/tools/*.mjs tools/; cp "$HERE/src/parts.txt" src/parts.txt
ok "first split" "$(rc $T/split.mjs)" 0; ok "build" "$(rc $T/build.mjs --check)" 0; ok "page unchanged" "$(git diff --quiet -- index.html; echo $?)" 0
g add .; g commit -m split; g branch base; ok "commit agrees" "$(rc $T/check.mjs HEAD)" 0; echo "     $(git diff --shortstat HEAD~1 HEAD)"
echo "     non-ASCII added lines as ship.sh counts them: $(git diff HEAD~1 HEAD | grep '^+' | grep -v '^+++' | LC_ALL=C grep -c '[^ -~]')"
ok "commit from before the split does not agree" "$(rc $T/check.mjs $OLD)" 1
# 1 page edited by hand
printf '%s\n' '/^  \/\* ---- Share (2026-11-01)/a\' '  // hand edit' > "$W/s.sed"; sed -i '' -f "$W/s.sed" index.html
ok "build refuses over a hand edit" "$(rc $T/build.mjs)" 1; ok "hand edit still there" "$(grep -c '// hand edit' index.html)" 1
ok "split takes it" "$(rc $T/split.mjs)" 0; ok "it is in its part" "$(grep -c '// hand edit' src/js/app/share.js)" 1; ok "agree" "$(rc $T/check.mjs)" 0; g commit -am hand
# 2 part edited, fresh worktree
g worktree add "../a second tree" -b fresh; cd "../a second tree" || exit 1
echo '  // src edit' >> src/js/app/share.js; ok "check sees it" "$(rc $T/check.mjs)" 1; ok "split refuses" "$(rc $T/split.mjs)" 1; ok "src edit still there" "$(grep -c '// src edit' src/js/app/share.js)" 1
ok "build takes it" "$(rc $T/build.mjs --check)" 0; ok "in the page" "$(grep -c '// src edit' index.html)" 1
# 3 only one side committed
g add src; g commit -m half; ok "ship check catches a forgotten index.html" "$(rc $T/check.mjs HEAD)" 1; g add index.html; g commit --amend -m full; ok "and is quiet with both" "$(rc $T/check.mjs HEAD)" 0
# 4 a new file nobody added, and one missing from parts.txt
echo '  // new' > src/js/app/new.js; ok "build refuses a file missing from parts.txt" "$(rc $T/build.mjs)" 1
awk '{print} /^js\/app\/share.js/{print "js/app/new.js | (nothing)"}' src/parts.txt > "$W/p.txt"; sed 's/| (nothing)/|   \/\/ new/' "$W/p.txt" > src/parts.txt
ok "builds once listed" "$(rc $T/build.mjs --check)" 0; g commit -am "forgot to add new.js"; ok "ship check catches the file nobody added" "$(rc $T/check.mjs HEAD)" 1; g add src; g commit --amend -m new; ok "quiet once added" "$(rc $T/check.mjs HEAD)" 0
# 5 two branches from after the split, same data file and line of the page
g checkout -q -b A base; python3 - <<'P'
import re;f='src/data/train-data/PS_TRAIN.json';L=open(f).read().split('\n');k=[i for i,l in enumerate(L) if '"id"' in l];L[k[2]]=re.sub(r'"id":"','"id":"A',L[k[2]],1);open(f,'w').write('\n'.join(L))
P
$T/build.mjs --check >/dev/null; g commit -am A
g checkout -q -b B base; python3 - <<'P'
import re;f='src/data/train-data/PS_TRAIN.json';L=open(f).read().split('\n');k=[i for i,l in enumerate(L) if '"id"' in l];L[k[-3]]=re.sub(r'"id":"','"id":"B',L[k[-3]],1);open(f,'w').write('\n'.join(L))
P
$T/build.mjs --check >/dev/null; g commit -am B; ok "B agrees" "$(rc $T/check.mjs HEAD)" 0
git merge A >"$W/m.txt" 2>&1; ok "only index.html clashes" "$(git diff --name-only --diff-filter=U | tr '\n' ' ')" "index.html "
ok "build refuses the marked page" "$(rc $T/build.mjs)" 1; git checkout -q HEAD -- index.html; ok "build after git checkout HEAD -- index.html" "$(rc $T/build.mjs --check)" 0; g add .; g commit -m merged
ok "both edits in the parts" "$(git diff --numstat base HEAD -- src | cut -f1,2 | tr '\t' ' ')" "2 2"; ok "and in the page" "$(git show base:index.html | node -e 'const f=require("fs"),g=s=>s.split("\n").find(l=>/PS_TRAIN = /.test(l)).split("\"id\":\""),a=g(f.readFileSync(0,"utf8")),b=g(f.readFileSync("index.html","utf8"));console.log(a.filter((x,i)=>x!==b[i]).length)')" 2; ok "merge agrees" "$(rc $T/check.mjs HEAD)" 0
# 6 a branch from before the split
g checkout -q oldwork; sed 's/hand edit/old branch work/' "$W/s.sed" > "$W/s2.sed"; sed -i '' -f "$W/s2.sed" index.html; g commit -am old
git merge base >"$W/m.txt" 2>&1; ok "old branch merges" "$?" 0; ok "its page and parts do not agree yet" "$(rc $T/check.mjs HEAD)" 1
ok "build refuses (it would drop the old work)" "$(rc $T/build.mjs)" 1; ok "old work still there" "$(grep -c 'old branch work' index.html)" 1
ok "split takes it" "$(rc $T/split.mjs)" 0; g add .; g commit -m "old, split"; ok "agrees" "$(rc $T/check.mjs HEAD)" 0; ok "in its part" "$(grep -c 'old branch work' src/js/app/share.js)" 1
# 7 the way back: undo the split commit
g checkout -q -b back base; git revert --no-edit HEAD >/dev/null 2>&1; ok "undo leaves the page as it was" "$(git diff --quiet $OLD HEAD -- index.html; echo $?)" 0; ok "and no src/" "$(git ls-files src | wc -l | tr -d ' ')" 0
# 8 an old branch that clashes with the page, merged into a branch that has src/
g checkout -b into base; sed -i '' 's|^  /\* ---- Share (2026-11-01)|  /* ---- SHARE (2026-11-01)|' index.html; ok "split with a reworded banner" "$(rc $T/split.mjs --fix)" 0; ok "build" "$(rc $T/build.mjs --check)" 0; g add .; g commit -m reworded
OLDC=$(git log --format=%H --grep='^old$' oldwork | head -1); g merge $OLDC; ok "it clashes in the page" "$(git diff --name-only --diff-filter=U)" "index.html"
ok "build refuses" "$(rc $T/build.mjs)" 1; ok "split refuses merge marks" "$(rc $T/split.mjs)" 1
git checkout -q HEAD -- index.html; ok "build refuses when the old work was thrown away" "$(rc $T/build.mjs)" 1; ok "check too" "$(rc $T/check.mjs)" 1
g checkout -m -- index.html; sed -i '' -E '/^(<<<<<<<|=======|>>>>>>>)/d' index.html; ok "settled as text, split takes it" "$(rc $T/split.mjs)" 0; ok "agree" "$(rc $T/check.mjs)" 0; ok "old work in its part" "$(cat src/js/app/*.js | grep -c 'old branch work')" 1
# 9 split never takes finished work back (found by the plan's checker, 2026-12-25)
g checkout -q -f base; g checkout -q -b undo base; X='s|^  // hand edit|  // hand edit 2|'; D='  // finished work'
echo "$D" >> src/js/app/sounds.js; g add src; g commit -m "a part without its page"; sed -i '' "$X" index.html
ok "A: a part committed without its page, then a hand edit: split refuses" "$(rc $T/split.mjs)" 1; ok "A: the work is still there" "$(grep -c 'finished work' src/js/app/sounds.js)" 1
g checkout -q -f base; g checkout -q -b undo2 base; rc $T/build.mjs >/dev/null; echo "$D" >> src/js/app/sounds.js; rc $T/build.mjs >/dev/null; git show HEAD:index.html > index.html; sed -i '' "$X" index.html
ok "B: a part built but not committed, then a tool's page made from HEAD: split refuses" "$(rc $T/split.mjs)" 1; ok "B: the work is still there" "$(grep -c 'finished work' src/js/app/sounds.js)" 1
g checkout -q -f base; g checkout -q -b undo3 base; echo "$D" >> src/js/app/sounds.js; rc $T/build.mjs >/dev/null; g commit -am "finished"; git show base:index.html > index.html; sed -i '' "$X" index.html
ok "B2: a tool that starts from an older page: split refuses" "$(rc $T/split.mjs)" 1; ok "B2: the work is still there" "$(grep -c 'finished work' src/js/app/sounds.js)" 1
# 10 files that would break the page, or go public for nothing
g checkout -q -f base; g checkout -q -b odd base; F=$(git ls-files 'src/data/*.svg.txt' | head -1); printf '\n' >> "$F"; ok "build refuses a new line inside a picture's text" "$(rc $T/build.mjs)" 1; git checkout -q -- "$F"
sed -i '' '1s/$/'"$(printf '\r')"'/' src/js/app/sounds.js; ok "build refuses Windows line endings" "$(rc $T/build.mjs)" 1; git checkout -q -- src/js/app/sounds.js
echo '{}' > src/data/nobody.json; ok "build goes on with a data file nobody uses" "$(rc $T/build.mjs)" 0; g add -A src; g commit -m stray; ok "and the ship check refuses it" "$(rc $T/check.mjs HEAD)" 1
