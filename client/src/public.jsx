import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  ClipboardList,
  GraduationCap,
  Mail,
  MapPin,
  Users,
} from "lucide-react";
import { useCampus, useQuery } from "./context";
import { Empty, Form, Heading, State, Tile } from "./components";
import { mutate } from "./api";
import toast from "react-hot-toast";

const features = [
  [
    CalendarDays,
    "Make time for campus",
    "Discover workshops, talks, and activities. Register from your workspace and keep upcoming events on your calendar.",
  ],
  [
    Users,
    "Find your community",
    "Meet students who share your interests, join active clubs, and follow their announcements.",
  ],
  [
    BookOpen,
    "Learn together",
    "Explore study resources by subject and bookmark material you want to revisit.",
  ],
  [
    ClipboardList,
    "Stay on top of coursework",
    "Track deadlines, priorities, and progress in a private assignment planner.",
  ],
];
export function Landing() {
  const { user } = useCampus();
  const events = useQuery("/events", { limit: 3 });
  const clubs = useQuery("/clubs", { limit: 3 });
  return (
    <>
      <section className="hero">
        <div className="public-container hero-inner">
          <div className="hero-copy">
            <p className="eyebrow">
              <GraduationCap size={17} /> Your campus, connected
            </p>
            <h1>
              Make more of
              <br />
              campus <em>life.</em>
            </h1>
            <p>
              Find your people, discover what’s happening, and keep your
              academic life organized in one place.
            </p>
            <div className="inline">
              <Link
                className="button primary large"
                to={user ? "/dashboard" : "/register"}
              >
                {user ? "Open dashboard" : "Join CampusConnect"}
                <ArrowRight size={18} />
              </Link>
              <a href="#upcoming" className="button large">
                Explore campus <ArrowDown size={17} />
              </a>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="hero-grid" />
            <div className="hero-orbit one" />
            <div className="hero-orbit two" />
            <div className="hero-icon hub">
              <GraduationCap strokeWidth={1.5} />
            </div>
            <div className="hero-icon book">
              <BookOpen />
            </div>
            <div className="hero-icon calendar">
              <CalendarDays />
            </div>
            <div className="hero-icon people">
              <Users />
            </div>
            <div className="hero-icon task">
              <Check />
            </div>
            <i className="star star-one">✦</i>
            <i className="star star-two">✦</i>
          </div>
        </div>
      </section>
      <section className="public-container feature-section">
        <p className="eyebrow">Connect. Collaborate. Grow.</p>
        <h2>Built for the way campus works</h2>
        <div className="feature-grid">
          {features.map(([Icon, title, description]) => (
            <article className="feature" key={title}>
              <div className="feature-icon">
                <Icon size={22} />
              </div>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>
      <section className="public-container landing-section" id="upcoming">
        <div className="section-head">
          <div>
            <p className="eyebrow">Campus events</p>
            <h2>What’s coming up</h2>
          </div>
          <Link className="text-link" to="/events">
            All events <ArrowRight size={16} />
          </Link>
        </div>
        <State query={events}>
          {(data) =>
            data.items.length ? (
              <div className="tiles">
                {data.items.map((item, index) => (
                  <Tile
                    key={item._id}
                    item={item}
                    index={index}
                    to={"/events/" + item._id}
                  />
                ))}
              </div>
            ) : (
              <Empty title="No upcoming events" />
            )
          }
        </State>
      </section>
      <section className="public-container landing-section">
        <div className="section-head">
          <div>
            <p className="eyebrow">Student clubs</p>
            <h2>Find your people</h2>
          </div>
          <Link className="text-link" to="/clubs">
            All clubs <ArrowRight size={16} />
          </Link>
        </div>
        <State query={clubs}>
          {(data) =>
            data.items.length ? (
              <div className="tiles">
                {data.items.map((item, index) => (
                  <Tile
                    key={item._id}
                    item={item}
                    index={index}
                    kind="club"
                    to={"/clubs/" + item._id}
                  />
                ))}
              </div>
            ) : (
              <Empty title="No clubs available" />
            )
          }
        </State>
      </section>
      <section className="public-container landing-section">
        <h2>Frequently asked questions</h2>
        <div className="faq">
          <details>
            <summary>Who can sign up?</summary>
            <p>
              Anyone can create a student account for the local CampusConnect
              demonstration. Coordinator and administrator roles are assigned by
              an administrator.
            </p>
          </details>
          <details>
            <summary>Who can see my assignments?</summary>
            <p>
              Your assignments are visible only to you. Campus event and club
              listings can be viewed publicly.
            </p>
          </details>
          <details>
            <summary>How do I get involved in a club?</summary>
            <p>
              Sign in, open the clubs directory, and choose Join club on the
              club’s page.
            </p>
          </details>
        </div>
      </section>
    </>
  );
}
export function AuthPage({ register = false }) {
  const { authenticate, user } = useCampus();
  const navigate = useNavigate();
  const location = useLocation();
  const fields = [
    ...(register ? [{ name: "name", autoComplete: "name", max: 100 }] : []),
    { name: "email", type: "email", autoComplete: "email", max: 254 },
    {
      name: "password",
      type: "password",
      max: 72,
      autoComplete: register ? "new-password" : "current-password",
    },
  ];
  async function submit(data) {
    await authenticate(register ? "register" : "login", data);
    const from = location.state?.from;
    navigate(
      typeof from === "string" && from.startsWith("/") && !from.startsWith("//")
        ? from
        : "/dashboard",
      { replace: true },
    );
  }
  return (
    <section className="public-container auth-layout">
      <div className="auth-art">
        <GraduationCap size={44} />
        <h2>Find your place on campus.</h2>
        <p>
          Connect with clubs, plan your week, and discover what’s happening.
        </p>
        <div className="auth-shape" />
      </div>
      <div className="auth-panel">
        <Heading
          title={register ? "Create your account" : "Welcome back"}
          description={
            register
              ? "Join CampusConnect as a student."
              : "Sign in to open your campus workspace."
          }
        />
        {user ? (
          <Link className="button primary" to="/dashboard">
            Open dashboard
          </Link>
        ) : (
          <>
            <Form
              fields={fields}
              submit={submit}
              label={register ? "Create account" : "Sign in"}
            />
            <p className="muted auth-switch">
              {register ? "Already have an account?" : "New to CampusConnect?"}{" "}
              <Link to={register ? "/login" : "/register"}>
                {register ? "Sign in" : "Create an account"}
              </Link>
            </p>
          </>
        )}
      </div>
    </section>
  );
}
export function About() {
  return (
    <section className="public-container prose-page">
      <Heading
        eyebrow="About CampusConnect"
        title="One workspace for campus life"
        description="CampusConnect is a full-stack development training project for student collaboration and campus management."
      />
      <div className="feature-grid">
        {features.map(([Icon, title, description]) => (
          <article className="feature" key={title}>
            <div className="feature-icon">
              <Icon size={22} />
            </div>
            <h3>{title}</h3>
            <p>{description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
export function Contact() {
  const fields = [
    { name: "name", autoComplete: "name" },
    { name: "email", type: "email", autoComplete: "email" },
    { name: "subject" },
    { name: "message", type: "textarea" },
  ];
  const navigate = useNavigate();
  return (
    <section className="public-container prose-page">
      <Heading
        title="Contact CampusConnect"
        description="Send feedback or ask the project team a question."
      />
      <div className="contact-layout">
        <article className="panel">
          <Mail size={25} />
          <h3>Project inquiries</h3>
          <p className="muted">
            Messages are sent to the CampusConnect administrator inbox.
          </p>
          <MapPin size={21} />
          <h3>CampusConnect</h3>
          <p className="muted">Full Stack Development training project.</p>
        </article>
        <article className="panel">
          <Form
            fields={fields}
            label="Send message"
            submit={async (data) => {
              await mutate("post", "/contact", data);
              toast.success("Message sent.");
              navigate("/");
            }}
          />
        </article>
      </div>
    </section>
  );
}
export function Privacy() {
  return (
    <section className="public-container prose-page">
      <Heading
        title="Privacy policy"
        description="How the CampusConnect application handles your information."
      />
      <article className="panel policy">
        <h2>Account data</h2>
        <p>
          We store the name, email, password hash, and profile preferences you
          provide. CampusConnect uses a session cookie to keep you signed in.
        </p>
        <h2>Campus activity</h2>
        <p>
          Authorized club managers can view names and academic details in their
          membership and event rosters. Personal assignments and bookmarks are
          limited to the signed-in account.
        </p>
        <h2>Public and shared content</h2>
        <p>
          Campus event and club listings can be publicly visible. Approved
          resources and lost and found listings are shared within their
          applicable views. Keep contact details and identity document
          information out of item descriptions.
        </p>
        <h2>Questions</h2>
        <p>
          Use the <Link to="/contact">contact form</Link> to reach a project
          administrator about your information.
        </p>
      </article>
    </section>
  );
}
export function NotFound() {
  return (
    <section className="public-container prose-page">
      <Heading
        eyebrow="404"
        title="Page not found"
        description="The page may have moved or the address may be incorrect."
        action={
          <Link className="button primary" to="/">
            Go home <ArrowRight size={17} />
          </Link>
        }
      />
    </section>
  );
}
