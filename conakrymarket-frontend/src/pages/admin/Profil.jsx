import React from 'react';
import ProfilCommun from '../dashboard/Profil';
import SectionDeuxFacteurs from '../../components/admin/SectionDeuxFacteurs';

// Même page que celle du marchand, plus la double authentification (obligatoire pour l'admin).
const ProfilAdmin = () => (
  <>
    <ProfilCommun />
    <div className="max-w-2xl mx-auto">
      <SectionDeuxFacteurs />
    </div>
  </>
);

export default ProfilAdmin;
