cd "$(dirname "$0")"
for spec in problem:17.0 stale:6.0 title:12.6 how:21.4 cli:12.2 numbers:12.2 limits:13.0 close:8.0; do
  n=${spec%%:*}; d=${spec##*:}; node render.cjs $n $d renders/$n.mp4 || exit 1
done
echo EXIT 0
