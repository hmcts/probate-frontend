#!/bin/bash
COMMIT_MESSAGE=`head -n1 $1`
PATTERN="^(PRO|PRI|DTSPB)-[0-9]+: "
MERGE_PATTERN="^Merge "

if [[ "$COMMIT_MESSAGE" =~ $MERGE_PATTERN ]]
then
    exit 0
fi

if [[ ! "$COMMIT_MESSAGE" =~ $PATTERN ]]
then
    echo "Commit rejected"
    echo "\"${COMMIT_MESSAGE}\" is not a valid commit message"
    echo "The commit message must start with a JIRA number in the format \"PRO-XXXX: \" (also supports PRI/DTSPB)"
    echo "For example \"DTSPB-1234: Add a really interesting feature\""
    echo "Git-generated merge commits (starting with \"Merge \") are allowed."
    exit 1
fi

exit 0
