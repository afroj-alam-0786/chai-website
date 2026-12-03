import { Link } from "react-router-dom";
function Home() {
  return (
    <div className="home">
      <img src={`${process.env.PUBLIC_URL}/images/hero11.jpg`} alt="chai" className="hero" />
      <h1 className="moving-text">
        Welcome to Desi Chai Piyakkad ☕
      </h1>
      <p>Har Ghunt Mein Desi Swag ☕</p>
      <Link to="/menu">
        <button className="hero-btn">Order Now</button>
      </Link>
    </div>
  );
}

export default Home;