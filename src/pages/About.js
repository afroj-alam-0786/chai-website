function About() {
  return (
    <div className="about-container">
      <div className="about-card">

        <div className="about-image">
          <img src={`${process.env.PUBLIC_URL}/images/owner.png`} alt="Owner" />
        </div>

        <div className="about-content">
          <h2>About Us ☕</h2>
          <p>
            <strong>Desi Chai Piyakkad</strong> is a local tea shop owned by
            <strong> Anand Kumar Laheri</strong>.
          </p>
          <p>
            We serve fresh, flavorful and authentic desi chai every day.
            From normal chai to special kulhad chai, every sip is made with love.
          </p>
          <button>Visit Us</button>
        </div>

      </div>
    </div>
  );
}

export default About;