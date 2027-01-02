type SponsorItemProps = {
  name: string;

  logo: string;

  className?: string;
};

const SponsorItem: React.FC<SponsorItemProps> = ({ name, className, logo }) => {
  return (
    <div className="flex flex-col items-center gap-4 m-4">
      <img src={logo} alt={name} className={`w-[12rem] h-auto max-w-[12rem] p-4 ${className}`} />
    </div>
  );
};

export default SponsorItem;
