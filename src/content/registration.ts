// Public submission endpoint. Preview builds can point to a separate deployment.
export const SCRIPT_URL = process.env.NEXT_PUBLIC_REGISTRATION_URL?.trim() ??
  "https://script.google.com/macros/s/AKfycbzmJBsSI-kmwzHy2sraNK9NXaEgBVHJ4bMl8P0Hos7qoAVQKqaDryudzOEbTgA4haCT/exec";
export const MAX_CV_MB = 5;

export const UNIVERSITIES = [
  "University of Colombo School of Computing (UCSC)",
  "University of Moratuwa",
  "University of Peradeniya",
  "University of Colombo",
  "University of Sri Jayewardenepura",
  "University of Jaffna",
  "University of Kelaniya",
  "University of Ruhuna",
  "University of Vavuniya",
  "Rajarata University",
  "Sabaragamuva University",
  "South Eastern University",
  "Eastern University",
  "Uva Wellassa University",
  "Wayamba University",
  "University of Vocational Technology (UNIVOTEC)",
  "Informatics Institute of Technology (IIT)",
  "Sri Lanka Institute of Information Technology (SLIIT)",
  "National Institute of Business Management (NIBM)",
  "NSBM Green University",
  "International College of Business and Technology (ICBT)",
  "General Sir John Kotelawala Defence University (KDU)",
  "Sri Lanka Technological Campus (SLTC)",
  "Esoft",
  "KAATSU International University (KIU)",
  "Open University of Sri Lanka (OUSL)",
  "Aquinas College",
  "Horizon Campus",
  "Other"
];
export const YEARS = ["1st year", "2nd year", "3rd year", "4th year"];
