import { Link } from "react-router-dom";
import ResponsiveImage from "./ResponsiveImage";

/** A photo tile linking to a category. `subtitle` is an optional Hindi name shown under the title. */
function ImageCard({ imageSrc, imageAlt, title, subtitle, description, to }) {
  return (
    <Link className="image-card image-card-link" to={to}>
      <ResponsiveImage src={imageSrc} alt={imageAlt} className="card-image" aspectClassName="ratio-card" />
      <div className="card-content">
        <h3>{title}</h3>
        {subtitle ? (
          <p className="image-card-hindi" lang="hi">
            {subtitle}
          </p>
        ) : null}
        <p>{description}</p>
      </div>
    </Link>
  );
}

export default ImageCard;
