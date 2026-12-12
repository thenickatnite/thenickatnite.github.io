-- Exports the monthly playlists (named YYYY-MM) from the Music app as tab-separated text,
-- one file per year, for scripts/import-playlists.js.
-- Run on a Mac: osascript scripts/export-playlists.applescript
-- Writes ~/nickbrown-playlists-export/<year>.tsv: a "## YYYY-MM" line per playlist, then
-- one "title<TAB>artist<TAB>album<TAB>seconds" line per song, in playlist order.
set dirPath to (POSIX path of (path to home folder)) & "nickbrown-playlists-export/"
do shell script "mkdir -p " & quoted form of dirPath
set thisYear to (year of (current date)) as integer
repeat with yr from 2023 to thisYear
	set prefix to (yr as text) & "-"
	set outText to ""
	tell application "Music"
		repeat with p in (every user playlist whose name starts with prefix)
			set outText to outText & "## " & (name of p) & linefeed
			repeat with t in tracks of p
				set outText to outText & (name of t) & tab & (artist of t) & tab & (album of t) & tab & ((duration of t) as integer) & linefeed
			end repeat
		end repeat
	end tell
	if outText is not "" then do shell script "printf '%s' " & quoted form of outText & " > " & quoted form of (dirPath & (yr as text) & ".tsv")
end repeat
return dirPath
