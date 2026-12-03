import { TabBar } from "./components/ui";
import { useRoute, useStore } from "./lib/store";
import { Start } from "./screens/Start";
import { Quiz } from "./screens/Quiz";
import { Today } from "./screens/Today";
import { Plan } from "./screens/Plan";
import { WorkoutEditor } from "./screens/WorkoutEditor";
import { Exercises } from "./screens/Exercises";
import { ExerciseDetail } from "./screens/ExerciseDetail";
import { CustomExercise } from "./screens/CustomExercise";
import { Player } from "./screens/Player";
import { Done } from "./screens/Done";
import { Profile } from "./screens/Profile";
import { History } from "./screens/History";
import { Wish } from "./screens/Wish";

export function App() {
  const { profile } = useStore();
  const [page, a] = useRoute();

  if (!profile.onboarded && page !== "quiz") return <Start />;

  const screen = (() => {
    switch (page) {
      case "start": return <Start />;
      case "quiz": return <Quiz />;
      case "plan": return <Plan />;
      case "workout": return <WorkoutEditor id={a} />;
      case "exercises": return <Exercises />;
      case "pick": return <Exercises pickFor={a} />;
      case "exercise": return <ExerciseDetail id={a} />;
      case "my-exercise": return <CustomExercise id={a} />;
      case "play": return <Player workoutId={a} />;
      case "done": return <Done />;
      case "profile": return <Profile />;
      case "history": return <History />;
      case "wish": return <Wish />;
      default: return <Today />;
    }
  })();

  const withTabs = ["today", "plan", "exercises", "profile"].includes(page) || !page;
  return (
    <div className={`app ${withTabs ? "with-tabs" : ""}`}>
      {screen}
      {withTabs && <TabBar active={page || "today"} />}
    </div>
  );
}
