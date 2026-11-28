import { Avatar } from "./ui";

type Participant = {
  id: string;
  name: string;
  points: number;
  avatar?: string;
  you?: boolean;
};

export default function ClassLeaderboard({
  participants,
}: {
  participants: Participant[];
}) {
  if (!participants.length) return <p>No participants yet.</p>;
  return (
    <div className="leaderboard-layout">
      <section className="leaderboard-board">
        <h3>Top three</h3>
        <ol className="leaderboard-podium">
          {participants.slice(0, 3).map((member, index) => (
            <li key={member.id} data-place={index + 1}>
              <Avatar name={member.name} image={member.avatar} />
              <strong>
                {member.name}
                {member.you && " (you)"}
              </strong>
              <span>{member.points} pts</span>
              <b className="podium-step" aria-label={`Rank ${index + 1}`}>
                {index + 1}
              </b>
            </li>
          ))}
        </ol>
      </section>
      <section className="leaderboard-board">
        <h3>All participants</h3>
        <ol className="leaderboard-people">
          {participants.map((member, index) => (
            <li key={member.id}>
              <span>{index + 1}</span>
              <Avatar name={member.name} image={member.avatar} />
              <strong>
                {member.name}
                {member.you && " (you)"}
              </strong>
              <b>{member.points} pts</b>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
