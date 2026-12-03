"""Source of the starter catalog. Run once to (re)generate data/exercises.json.

Later edits go straight into data/exercises.json; this file stays as documentation of the fields.

Fields:
  id            stable slug, never rename (plans reference it)
  name          Russian name shown in the app
  name_en       English name, used to match frames in free-exercise-db
  equipment     required equipment: [] = bodyweight; dumbbells, ankle_weights, bands, kettlebell, jump_rope, chair
  optional      equipment that makes it harder but is not required
  muscles       glutes, legs, core, back, chest, shoulders, arms, full_body, cardio
  category      strength | cardio | core | mobility
  level         1 beginner .. 3 advanced
  mode          reps | time
  default       reps or seconds per set
  impact        low | high (jumps)
  knees, back   True when the exercise loads knees / lower back noticeably
  unilateral    True when done per side (reps are per side)
  steps         short technique steps (Russian)
  images        frames (filled by scripts/import_images.py), shown as an animation
"""

import json
from pathlib import Path

E = []


def ex(id, name, name_en, muscles, category, level, mode, default, steps, equipment=(), optional=(),
       impact="low", knees=False, back=False, unilateral=False):
    E.append({
        "id": id, "name": name, "name_en": name_en, "equipment": list(equipment), "optional": list(optional),
        "muscles": muscles, "category": category, "level": level, "mode": mode, "default": default,
        "impact": impact, "knees": knees, "back": back, "unilateral": unilateral, "steps": steps,
        "source_id": None, "images": [],
    })


# --- Bodyweight: lower body ---
ex("squat", "Приседания", "Bodyweight Squat", ["legs", "glutes"], "strength", 1, "reps", 15,
   ["Стопы на ширине плеч, носки чуть врозь.", "Отведите таз назад и опуститесь до параллели бёдер с полом.", "Колени смотрят по направлению носков, спина ровная.", "Поднимитесь, сжимая ягодицы."],
   optional=["dumbbells"], knees=True)
ex("sumo_squat", "Приседания сумо", "Plie Squat", ["glutes", "legs"], "strength", 1, "reps", 15,
   ["Широкая постановка стоп, носки развёрнуты наружу.", "Опускайтесь вниз, разводя колени в стороны.", "Корпус прямой, поднимайтесь через пятки."],
   optional=["dumbbells", "kettlebell"], knees=True)
ex("glute_bridge", "Ягодичный мостик", "Butt Lift (Bridge)", ["glutes", "legs"], "strength", 1, "reps", 15,
   ["Лягте на спину, стопы на полу у таза.", "Поднимите таз, сжимая ягодицы, до прямой линии от плеч до колен.", "Задержитесь на секунду и плавно опуститесь."],
   optional=["dumbbells", "bands"])
ex("single_leg_bridge", "Мостик на одной ноге", "Single Leg Glute Bridge", ["glutes", "legs"], "strength", 2, "reps", 10,
   ["Из положения мостика выпрямите одну ногу.", "Поднимайте таз за счёт опорной ноги, таз не перекашивается.", "Сделайте все повторы и смените ногу."],
   unilateral=True)
ex("reverse_lunge", "Выпады назад", "Bodyweight Lunge", ["legs", "glutes"], "strength", 1, "reps", 10,
   ["Шагните назад и опуститесь, пока оба колена не согнутся под 90°.", "Переднее колено над стопой.", "Оттолкнитесь передней ногой и вернитесь."],
   optional=["dumbbells"], knees=True, unilateral=True)
ex("side_lunge", "Боковые выпады", "Side Lunge", ["legs", "glutes"], "strength", 2, "reps", 10,
   ["Широкий шаг в сторону, таз назад, вторая нога прямая.", "Вес на пятке согнутой ноги.", "Оттолкнитесь и вернитесь в центр."],
   optional=["dumbbells"], knees=True, unilateral=True)
ex("donkey_kick", "Отведение ноги назад на четвереньках", "Glute Kickback", ["glutes"], "strength", 1, "reps", 15,
   ["Встаньте на четвереньки, спина ровная.", "Согнутой ногой толкните пятку вверх к потолку.", "Не прогибайтесь в пояснице, опустите ногу медленно."],
   optional=["ankle_weights", "bands"], unilateral=True)
ex("fire_hydrant", "«Пожарный гидрант»", "Fire Hydrant", ["glutes"], "strength", 1, "reps", 15,
   ["На четвереньках отведите согнутую ногу в сторону.", "Таз остаётся ровным, корпус не заваливается.", "Медленно верните ногу."],
   optional=["ankle_weights", "bands"], unilateral=True)
ex("side_leg_raise", "Махи ногой лёжа на боку", "Side Leg Raises", ["glutes", "legs"], "strength", 1, "reps", 15,
   ["Лягте на бок, ноги прямые одна на другой.", "Поднимите верхнюю ногу вверх, носок смотрит вперёд.", "Опускайте медленно, не касаясь второй ноги."],
   optional=["ankle_weights", "bands"], unilateral=True)
ex("wall_sit", "Стульчик у стены", "Wall Sit", ["legs", "glutes"], "strength", 1, "time", 30,
   ["Прижмитесь спиной к стене и опуститесь до угла 90° в коленях.", "Колени над стопами, дышите ровно.", "Держите положение."],
   knees=True)
ex("calf_raise", "Подъёмы на носки", "Standing Calf Raises", ["legs"], "strength", 1, "reps", 20,
   ["Встаньте прямо, можно придерживаться за стену.", "Поднимитесь на носки как можно выше.", "Медленно опуститесь."],
   optional=["dumbbells"])
ex("step_up", "Зашагивания на стул", "Step-up with Knee Raise", ["legs", "glutes"], "strength", 2, "reps", 10,
   ["Поставьте ногу на устойчивый стул или ступеньку.", "Поднимитесь, выпрямляя опорную ногу.", "Опуститесь подконтрольно и повторите."],
   equipment=["chair"], optional=["dumbbells"], knees=True, unilateral=True)
ex("jump_squat", "Приседания с выпрыгиванием", "Freehand Jump Squat", ["legs", "glutes", "cardio"], "cardio", 2, "reps", 12,
   ["Присядьте и мощно выпрыгните вверх.", "Приземляйтесь мягко на полную стопу.", "Сразу уходите в следующий присед."],
   impact="high", knees=True)

# --- Bodyweight: upper body ---
ex("knee_pushup", "Отжимания с колен", "Push-Up Wide", ["chest", "arms", "shoulders"], "strength", 1, "reps", 10,
   ["Упор лёжа с опорой на колени, руки чуть шире плеч.", "Тело прямое от головы до колен.", "Опуститесь грудью к полу и выжмите себя вверх."])
ex("pushup", "Отжимания", "Pushups", ["chest", "arms", "shoulders", "core"], "strength", 2, "reps", 10,
   ["Упор лёжа, руки чуть шире плеч.", "Корпус как доска, таз не провисает.", "Опуститесь почти до пола и выжмите вверх."])
ex("chair_dips", "Обратные отжимания от стула", "Bench Dips", ["arms", "shoulders"], "strength", 1, "reps", 12,
   ["Сядьте на край устойчивого стула, руки рядом с тазом.", "Сместите таз вперёд и опускайтесь, сгибая локти назад.", "Выпрямите руки."],
   equipment=["chair"])
ex("superman", "«Супермен»", "Superman", ["back", "glutes"], "strength", 1, "reps", 12,
   ["Лягте на живот, руки вытянуты вперёд.", "Одновременно поднимите руки, грудь и ноги.", "Задержитесь на 2 секунды и опуститесь."])
ex("plank_shoulder_tap", "Планка с касанием плеч", "Plank Shoulder Tap", ["core", "shoulders"], "core", 2, "reps", 16,
   ["Упор на прямых руках, стопы чуть шире.", "Поочерёдно касайтесь рукой противоположного плеча.", "Таз не раскачивается."])

# --- Core ---
ex("plank", "Планка", "Plank", ["core"], "core", 1, "time", 30,
   ["Упор на предплечьях, локти под плечами.", "Тело прямое, живот подтянут, ягодицы напряжены.", "Дышите и держите."])
ex("side_plank", "Боковая планка", "Side Bridge", ["core"], "core", 2, "time", 20,
   ["Лягте на бок, упор на предплечье.", "Поднимите таз до прямой линии тела.", "Держите, затем смените сторону."],
   unilateral=True)
ex("crunch", "Скручивания", "Crunches", ["core"], "core", 1, "reps", 15,
   ["Лягте на спину, колени согнуты, руки у висков.", "Скругляясь, оторвите лопатки от пола.", "Поясница прижата, медленно вниз."])
ex("bicycle_crunch", "Велосипед", "Air Bike", ["core"], "core", 2, "reps", 20,
   ["Лёжа на спине, плечи приподняты.", "Тянитесь локтем к противоположному колену, вторая нога выпрямляется.", "Чередуйте стороны."])
ex("reverse_crunch", "Обратные скручивания", "Reverse Crunch", ["core"], "core", 1, "reps", 12,
   ["Лёжа на спине, ноги согнуты и подняты.", "Подтяните колени к груди, отрывая таз.", "Медленно вернитесь."])
ex("dead_bug", "«Мёртвый жук»", "Dead Bug", ["core"], "core", 1, "reps", 12,
   ["Лёжа на спине, руки вверх, ноги согнуты под 90°.", "Опустите противоположные руку и ногу к полу.", "Поясница всё время прижата."])
ex("leg_raise", "Подъём ног лёжа", "Flat Bench Lying Leg Raise", ["core"], "core", 2, "reps", 12,
   ["Лёжа на спине, руки вдоль тела.", "Поднимите прямые ноги до вертикали.", "Опускайте медленно, не отрывая поясницу."],
   optional=["ankle_weights"], back=True)
ex("flutter_kicks", "Ножницы", "Flutter Kicks", ["core"], "core", 2, "time", 30,
   ["Лёжа на спине, ноги прямые чуть над полом.", "Быстро чередуйте небольшие махи ногами вверх-вниз.", "Поясница прижата."],
   optional=["ankle_weights"], back=True)
ex("russian_twist", "Русские скручивания", "Russian Twist", ["core"], "core", 2, "reps", 20,
   ["Сядьте, отклонитесь назад, стопы на полу или на весу.", "Поворачивайте корпус из стороны в сторону.", "Движение идёт от рёбер, не только руками."],
   optional=["dumbbells"], back=True)
ex("bird_dog", "«Птица-собака»", "Bird Dog", ["core", "back", "glutes"], "core", 1, "reps", 12,
   ["На четвереньках вытяните противоположные руку и ногу.", "Задержитесь на 2 секунды, корпус неподвижен.", "Смените сторону."])

# --- Cardio ---
ex("march", "Марш на месте", "Marching in place", ["cardio"], "cardio", 1, "time", 60,
   ["Шагайте на месте, высоко поднимая колени.", "Работайте руками.", "Хороший вариант для разминки."])
ex("step_jacks", "Шаги в стороны с руками", "Step Jacks", ["cardio", "full_body"], "cardio", 1, "time", 40,
   ["Шаг в сторону с подъёмом рук над головой.", "Вернитесь и шагните в другую сторону.", "Без прыжков — щадит колени."])
ex("jumping_jacks", "Прыжки «звёздочка»", "Jumping Jacks", ["cardio", "full_body"], "cardio", 1, "time", 40,
   ["Прыжком разведите ноги и поднимите руки.", "Прыжком вернитесь.", "Приземляйтесь мягко."],
   impact="high")
ex("high_knees", "Бег с высоким подниманием колен", "High Knees", ["cardio"], "cardio", 2, "time", 30,
   ["Бегите на месте, поднимая колени до уровня таза.", "Активно работайте руками.", "Держите темп."],
   impact="high")
ex("mountain_climbers", "Скалолаз", "Mountain Climbers", ["cardio", "core"], "cardio", 2, "time", 30,
   ["Упор лёжа на прямых руках.", "Поочерёдно подтягивайте колени к груди.", "Таз не поднимается."])
ex("skater", "Конькобежец", "Skater", ["cardio", "legs", "glutes"], "cardio", 2, "time", 30,
   ["Прыжок в сторону на одну ногу, вторая уходит назад.", "Касание пола рукой по желанию.", "Прыжок в другую сторону."],
   impact="high", knees=True)
ex("burpee", "Бёрпи", "Burpee", ["cardio", "full_body"], "cardio", 3, "reps", 10,
   ["Присед, руки на пол, прыжком в планку.", "Прыжком верните ноги к рукам.", "Выпрыгните вверх с хлопком."],
   impact="high", knees=True)
ex("jump_rope", "Скакалка", "Rope Jumping", ["cardio"], "cardio", 1, "time", 60,
   ["Прыгайте на носках невысоко.", "Вращайте скакалку кистями, локти у корпуса.", "Сбились — продолжайте без паузы."],
   equipment=["jump_rope"], impact="high")

# --- Dumbbells ---
ex("db_goblet_squat", "Гоблет-приседания", "Goblet Squat", ["legs", "glutes"], "strength", 1, "reps", 12,
   ["Держите гантель вертикально у груди.", "Приседайте, отводя таз назад, локти между коленями.", "Поднимитесь, корпус прямой."],
   equipment=["dumbbells"], knees=True)
ex("db_rdl", "Румынская тяга с гантелями", "Stiff-Legged Dumbbell Deadlift", ["glutes", "legs", "back"], "strength", 2, "reps", 12,
   ["Гантели перед бёдрами, колени слегка согнуты.", "Наклоняйтесь, отводя таз назад, гантели скользят по ногам.", "Почувствуйте натяжение сзади бедра и вернитесь, сжимая ягодицы."],
   equipment=["dumbbells"], back=True)
ex("db_reverse_lunge", "Выпады назад с гантелями", "Dumbbell Rear Lunge", ["legs", "glutes"], "strength", 2, "reps", 10,
   ["Гантели в опущенных руках.", "Шаг назад и опуститесь до 90° в коленях.", "Вернитесь, отталкиваясь передней ногой."],
   equipment=["dumbbells"], knees=True, unilateral=True)
ex("db_hip_thrust", "Ягодичный мост с гантелью", "Barbell Glute Bridge", ["glutes"], "strength", 1, "reps", 15,
   ["Лёжа на спине, гантель на тазу, придерживайте руками.", "Поднимите таз, сжимая ягодицы.", "Задержитесь и опуститесь."],
   equipment=["dumbbells"])
ex("db_sumo_squat", "Сумо-приседания с гантелью", "Dumbbell Plie Squat", ["glutes", "legs"], "strength", 1, "reps", 15,
   ["Широкая стойка, гантель в опущенных руках между ног.", "Приседайте, разводя колени.", "Поднимитесь через пятки."],
   equipment=["dumbbells"], knees=True)
ex("db_row", "Тяга гантелей в наклоне", "Bent Over Two-Dumbbell Row", ["back", "arms"], "strength", 1, "reps", 12,
   ["Наклон вперёд с прямой спиной, колени чуть согнуты.", "Тяните гантели к поясу, сводя лопатки.", "Опускайте медленно."],
   equipment=["dumbbells"], back=True)
ex("db_shoulder_press", "Жим гантелей стоя", "Standing Dumbbell Press", ["shoulders", "arms"], "strength", 1, "reps", 12,
   ["Гантели у плеч, ладони вперёд.", "Выжмите вверх, не прогибая поясницу.", "Опустите до уровня ушей."],
   equipment=["dumbbells"])
ex("db_lateral_raise", "Разведение гантелей в стороны", "Side Lateral Raise", ["shoulders"], "strength", 1, "reps", 12,
   ["Гантели вдоль тела, локти чуть согнуты.", "Поднимите руки в стороны до уровня плеч.", "Опускайте медленно."],
   equipment=["dumbbells"])
ex("db_curl", "Сгибания рук на бицепс", "Dumbbell Bicep Curl", ["arms"], "strength", 1, "reps", 12,
   ["Локти прижаты к корпусу.", "Согните руки, поднимая гантели к плечам.", "Опускайте без рывка."],
   equipment=["dumbbells"])
ex("db_hammer_curl", "Сгибания «молот»", "Hammer Curls", ["arms"], "strength", 1, "reps", 12,
   ["Ладони смотрят друг на друга.", "Поднимите гантели к плечам.", "Локти не уходят вперёд."],
   equipment=["dumbbells"])
ex("db_triceps_ext", "Разгибание руки из-за головы", "Standing Dumbbell Triceps Extension", ["arms"], "strength", 1, "reps", 12,
   ["Гантель двумя руками над головой.", "Опустите её за голову, сгибая локти.", "Выпрямите руки, локти смотрят вперёд."],
   equipment=["dumbbells"])
ex("db_floor_press", "Жим гантелей лёжа на полу", "Dumbbell Floor Press", ["chest", "arms"], "strength", 1, "reps", 12,
   ["Лёжа на спине, гантели над грудью.", "Опустите локти до касания пола.", "Выжмите вверх."],
   equipment=["dumbbells"])
ex("db_fly", "Разведение гантелей лёжа", "Dumbbell Flyes", ["chest"], "strength", 2, "reps", 12,
   ["Лёжа, гантели над грудью, локти чуть согнуты.", "Разведите руки в стороны по дуге.", "Сведите обратно, напрягая грудь."],
   equipment=["dumbbells"])
ex("db_thruster", "Трастер с гантелями", "Dumbbell Squat To Shoulder Press", ["full_body", "legs", "shoulders"], "strength", 2, "reps", 10,
   ["Гантели у плеч, присядьте.", "Вставая, выжмите гантели над головой одним движением.", "Опустите гантели и снова присядьте."],
   equipment=["dumbbells"], knees=True)
ex("db_deadbug_press", "Жим гантелей в «мёртвом жуке»", "Dumbbell Dead Bug", ["core", "chest"], "core", 2, "reps", 10,
   ["Лёжа, гантели над грудью, ноги под 90°.", "Опустите одну ногу, удерживая гантели неподвижно.", "Поясница прижата."],
   equipment=["dumbbells"])

# --- Ankle weights ---
ex("aw_standing_kickback", "Отведение ноги назад стоя с утяжелителем", "Standing Glute Kickback", ["glutes"], "strength", 1, "reps", 15,
   ["Держитесь за опору, корпус слегка наклонён.", "Отведите прямую ногу назад-вверх.", "Поясница не прогибается."],
   equipment=["ankle_weights"], unilateral=True)
ex("aw_standing_abduction", "Отведение ноги в сторону стоя", "Standing Hip Abduction", ["glutes", "legs"], "strength", 1, "reps", 15,
   ["Держитесь за опору.", "Отведите прямую ногу в сторону.", "Медленно верните, не касаясь пола."],
   equipment=["ankle_weights"], unilateral=True)
ex("aw_lying_hip_adduction", "Приведение ноги лёжа на боку", "Side Lying Hip Adduction", ["legs"], "strength", 1, "reps", 15,
   ["Лягте на бок, верхнюю ногу поставьте перед собой.", "Поднимайте нижнюю прямую ногу.", "Опускайте медленно."],
   equipment=["ankle_weights"], unilateral=True)

# --- Bands ---
ex("band_lateral_walk", "Шаги в сторону с резинкой", "Monster Walk", ["glutes"], "strength", 1, "reps", 16,
   ["Резинка над коленями или на лодыжках, полуприсед.", "Шагайте в сторону, сохраняя натяжение.", "Сделайте шаги в обе стороны."],
   equipment=["bands"])
ex("band_clamshell", "«Ракушка» с резинкой", "Clam", ["glutes"], "strength", 1, "reps", 15,
   ["Лёжа на боку, колени согнуты, резинка над коленями.", "Раскройте верхнее колено, стопы вместе.", "Медленно закройте."],
   equipment=["bands"], unilateral=True)
ex("band_bridge_abduction", "Мостик с разведением коленей", "Glute Bridge Abduction", ["glutes"], "strength", 1, "reps", 15,
   ["Резинка над коленями, положение мостика.", "Поднимите таз и разведите колени в стороны.", "Сведите колени и опуститесь."],
   equipment=["bands"])
ex("band_pull_apart", "Разведение резинки перед грудью", "Band Pull Apart", ["back", "shoulders"], "strength", 1, "reps", 15,
   ["Резинка в прямых руках перед грудью.", "Разведите руки в стороны, сводя лопатки.", "Медленно верните."],
   equipment=["bands"])
ex("band_row", "Тяга резинки сидя", "Seated Band Row", ["back", "arms"], "strength", 1, "reps", 15,
   ["Сидя, резинка за стопами.", "Тяните концы к поясу, сводя лопатки.", "Спина прямая."],
   equipment=["bands"])

# --- Kettlebell ---
ex("kb_swing", "Махи гирей", "One-Arm Kettlebell Swings", ["glutes", "legs", "full_body"], "strength", 2, "reps", 15,
   ["Гиря между ног, наклон с прямой спиной.", "Резко выпрямите таз — гиря взлетает до груди.", "Руки только направляют, работают ягодицы."],
   equipment=["kettlebell"], back=True)
ex("kb_goblet_squat", "Гоблет-приседания с гирей", "Kettlebell Goblet Squat", ["legs", "glutes"], "strength", 1, "reps", 12,
   ["Держите гирю за рукоять у груди.", "Приседайте глубоко, спина прямая.", "Поднимитесь через пятки."],
   equipment=["kettlebell"], knees=True)

# --- Mobility (warm-up / cool-down) ---
ex("cat_cow", "«Кошка-корова»", "Cat Stretch", ["back"], "mobility", 1, "time", 40,
   ["На четвереньках на вдохе прогнитесь, на выдохе округлите спину.", "Двигайтесь медленно вместе с дыханием."])
ex("child_pose", "Поза ребёнка", "Child's Pose", ["back"], "mobility", 1, "time", 40,
   ["Сядьте на пятки, вытяните руки вперёд, лоб к полу.", "Расслабьте спину и дышите."])
ex("hip_flexor_stretch", "Растяжка передней поверхности бедра", "Kneeling Hip Flexor", ["legs"], "mobility", 1, "time", 30,
   ["Выпад с опорой на колено.", "Подайте таз вперёд до натяжения спереди бедра.", "Смените ногу."],
   unilateral=True)
ex("hamstring_stretch", "Растяжка задней поверхности бедра", "Hamstring Stretch", ["legs"], "mobility", 1, "time", 30,
   ["Сидя, одна нога прямая.", "Тянитесь грудью к колену с прямой спиной.", "Смените ногу."],
   unilateral=True)
ex("glute_stretch", "Растяжка ягодиц лёжа", "Piriformis Stretch", ["glutes"], "mobility", 1, "time", 30,
   ["Лёжа на спине, положите лодыжку на колено другой ноги.", "Подтяните ноги к груди.", "Смените сторону."],
   unilateral=True)

if __name__ == "__main__":
    out = Path(__file__).resolve().parents[1] / "data" / "exercises.json"
    out.parent.mkdir(exist_ok=True)
    out.write_text(json.dumps({"version": 1, "exercises": E}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{len(E)} exercises -> {out}")
