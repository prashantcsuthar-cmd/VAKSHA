import { CrowdCanvas } from './ui/CrowdCanvas';

export interface CrowdHeroProps {
  apiState?: 'checking' | 'online' | 'offline';
  apiLabel?: string;
}

export function CrowdHero({
  apiState = 'online',
  apiLabel = 'Gateway Active',
}: CrowdHeroProps) {
  return (
    <section className="crowd-hero" id="crowd-stream">
      <div className="crowd-hero-inner">
        <div className="crowd-hero-pill">
          <span>Pre-Inference Safety Gateway</span>
          <span className="crowd-hero-sep">·</span>
          <span className={`crowd-hero-dot ${apiState}`}></span>
          <span className="crowd-hero-status">{apiLabel}</span>
        </div>

        <h1 className="crowd-hero-title">
          Every prompt passes through <em>VAKSHA</em> before your model sees a token.
        </h1>

        <p className="crowd-hero-sub">
          Inspecting English, Kannada, and code-mixed Kanglish traffic at the edge so adversarial
          requests are stopped with zero downstream inference cost.
        </p>

        <div className="crowd-hero-actions">
          <a href="#tester" className="btn-primary">
            Test Live Gateway
          </a>
          <a href="#overview" className="btn-secondary">
            How It Works
          </a>
        </div>
      </div>

      <div className="crowd-top-bar">
        <div className="signal-pill">
          <span className="live-dot"></span>
          <span>Pre-Inference Prompt Stream · EN / KN / Kanglish</span>
        </div>
        <div className="intercept-monitor">
          <span>VAKSHA EDGE:</span>
          <span className="accent-num" id="activeInterceptLabel">
            3 LIVE SIGNALS TRACKED
          </span>
        </div>
      </div>

      <div className="crowd-stage" id="crowdStage">
        <CrowdCanvas />
        <svg className="crowd-connector-svg" id="crowdConnectorSvg"></svg>
        <div className="callout-layer" id="calloutLayer"></div>
        <div className="crowd-fade"></div>
      </div>
    </section>
  );
}

export default CrowdHero;
