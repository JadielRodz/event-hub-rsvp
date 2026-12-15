import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { Spinner, useDocumentTitle } from '../components/ui';

export function LandingPage() {
  const { user, ready } = useAuth();
  useDocumentTitle('Synathrozo - Free Event Invitations & RSVP Management');
  if (!ready) return <Spinner label="Loading..." />;
  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="landing-page">
      <nav className="landing-nav">
        <div className="landing-nav-inner">
          <Link to="/" className="landing-logo">
            Synathrozo
          </Link>
          <div className="landing-nav-links">
            <Link to="/login" className="btn btn-outline btn-sm">
              Log In
            </Link>
            <Link to="/signup" className="btn btn-primary btn-sm">
              Sign Up Free
            </Link>
          </div>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-content">
          <h1>
            Beautiful Invitations.
            <br />
            Simple RSVPs.
          </h1>
          <p className="hero-subtitle">
            Create stunning event invitations and track guest responses in one place. No design
            skills needed. Completely free.
          </p>
          <div className="hero-actions">
            <Link to="/signup" className="btn btn-primary btn-lg">
              Get Started Free
            </Link>
            <a href="#how-it-works" className="btn btn-outline btn-lg">
              See How It Works
            </a>
          </div>
          <p className="hero-note">No credit card required. Free forever.</p>
        </div>
      </section>

      <section id="how-it-works" className="section how-it-works">
        <div className="section-inner">
          <h2 className="section-title">How It Works</h2>
          <p className="section-subtitle">Three simple steps to your perfect event</p>
          <div className="steps">
            <div className="step">
              <div className="step-number">1</div>
              <h3>Create Your Event</h3>
              <p>
                Choose from beautiful templates or upload your own design. Add your event details,
                date, and location.
              </p>
            </div>
            <div className="step">
              <div className="step-number">2</div>
              <h3>Invite Your Guests</h3>
              <p>
                Add guest emails and send personalized invitations. Each guest gets a unique RSVP
                link.
              </p>
            </div>
            <div className="step">
              <div className="step-number">3</div>
              <h3>Track Responses</h3>
              <p>
                See who&apos;s coming in real-time. Get guest counts, notes, and messages in one
                dashboard.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="section features">
        <div className="section-inner">
          <h2 className="section-title">Everything You Need</h2>
          <p className="section-subtitle">Simple tools for memorable events</p>
          <div className="features-grid">
            {[
              [
                'Event Management',
                'Create and manage multiple events. Edit details anytime, even after sending invitations.',
              ],
              [
                'Email Invitations',
                'Send beautiful email invitations that match your event theme. Guests click to RSVP instantly.',
              ],
              [
                'Guest Tracking',
                'See responses in real-time. Know exactly how many guests are attending and who is still deciding.',
              ],
              [
                'Beautiful Templates',
                'Choose from elegant designs for any occasion. Baby showers, weddings, birthdays, and more.',
              ],
              [
                'Gift Registry Links',
                'Add links to your gift registries. Guests see them after they RSVP.',
              ],
              [
                'Special Activities',
                'Share event schedules and special activities like games or raffles with your confirmation emails.',
              ],
            ].map(([title, copy]) => (
              <div className="feature" key={title}>
                <div className="feature-icon" aria-hidden="true">
                  ✦
                </div>
                <h3>{title}</h3>
                <p>{copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section perfect-for">
        <div className="section-inner">
          <h2 className="section-title">Perfect For</h2>
          <div className="occasions">
            {[
              'Baby Showers',
              'Weddings',
              'Birthday Parties',
              'Graduations',
              'Anniversaries',
              'Holiday Gatherings',
              'Bridal Showers',
              'Dinner Parties',
            ].map((occasion) => (
              <span className="occasion" key={occasion}>
                {occasion}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="section cta">
        <div className="section-inner">
          <h2>Ready to Plan Your Event?</h2>
          <p>Start planning your next event in minutes. No experience needed.</p>
          <Link to="/signup" className="btn btn-primary btn-lg">
            Create Your Free Account
          </Link>
          <p className="cta-note">
            Already have an account? <Link to="/login">Log in here</Link>
          </p>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <span className="landing-logo">Synathrozo</span>
            <p>Making event planning simple and beautiful.</p>
          </div>
          <div className="footer-links">
            <Link to="/login">Log In</Link>
            <Link to="/signup">Sign Up</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <p>&copy; 2026 Synathrozo. Free to use, Enjoy!</p>
        </div>
      </footer>
    </div>
  );
}
