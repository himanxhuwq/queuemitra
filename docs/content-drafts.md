# Content drafts waiting for the client's approval

frontend-dev drafted every patient-facing string in English, Hindi and Bengali. They live in one
file, `app/src/lib/i18n.ts` (keys listed there, one per line, same key in all three languages).
Please have a native Hindi and a native Bengali reader check them before launch.

| Page | Field | English draft |
|---|---|---|
| All | Emergency button | Emergency? Go to Casualty / call 112 |
| All | Offline banner | You are offline. The assistant needs internet. Please go to the reception desk. |
| Home | Language chooser | ভাষা বেছে নিন / भाषा चुनें / Choose your language |
| Home | Headline (h1) | Get your hospital token |
| Home | Intro | No need to stand in line. See your turn live on your phone. |
| Home | Voice button + hint | Tap and speak. Say what you need, like: I want to see the eye doctor tomorrow. |
| Home | Form intro | Or get your token in 3 steps |
| Home | Step titles | Which doctor do you need? / When do you want to come? / Your name and phone |
| Home | Department plain names | General OPD, ENT (ear, nose, throat), Bones (Orthopaedics), Children (Paediatrics), Eye |
| Home | Main button | Get my token |
| Home | Someone else option | This token is for someone else |
| Home | Errors | Please write the patient's name. / Please enter a 10-digit mobile number. / That time just filled up. Please pick another time. |
| Home | Hospital info headings | Doctors today / Visiting hours / Please bring / Address |
| Assistant | Title + promise | Ask QueueMitra. Gets your token and tells your wait. No medical advice. |
| Assistant | Greeting | Namaste. Tell me which doctor you need and when. I will get your token. |
| Assistant | Suggestions | I want to see the ENT doctor tomorrow / What documents should I bring? |
| Token | States | Your turn is near. Please wait outside {room}. / Your turn now. Please go to {room}. / Doctor on a short break. Your place is kept. / Your turn passed. Please go to the reception desk. |
| Token | Wait | {n} people before you / about {n} min |
| Token | Leave helper | Minutes to reach the hospital / Leave home at {time} |
| Queue | Labels | Live queue / Now seeing / Next / {n} waiting / No one waiting |
| Staff | Buttons | Call next, Done, Skip, Priority, Pause doctor / Resume, Add walk-in |

Facts (hospital name, address, doctors, rooms, hours, documents) come from the backend seed and are
obviously fake ("Sample City Hospital", "Dr. Sample ..."); no facts were drafted on the frontend.
