const idOf = (value) => String(value?._id || value || '');

/**
 * Who bats and who bowls in the super over innings about to start. The side
 * that batted second in the match bats first in every super over (the server's
 * startSuperOverInnings has the same rule). `teams` is not in batting order:
 * after the toss teams[1] can bat first.
 */
export function superOverSides(match) {
    const teams = match?.teams || [];
    const innings = match?.innings || [];
    const teamOf = (index) => teams.find((team) => idOf(team) && idOf(team) === idOf(innings[index]?.team)) || teams[index];
    const [battedFirst, battedSecond] = [teamOf(0), teamOf(1)];
    return innings.length % 2 === 0
        ? { battingTeam: battedSecond, bowlingTeam: battedFirst }
        : { battingTeam: battedFirst, bowlingTeam: battedSecond };
}
