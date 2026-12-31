



// import React, { useState, useEffect } from 'react';
// import { Plus, Edit, Trash2, MoveUp, MoveDown, Image as ImageIcon, Upload, X, ChevronLeft, ChevronRight, Play, FileText, Users, Calendar, Film, Tag, Clock } from 'lucide-react';
// import { Button } from '../components/ui/Button';
// import { Input } from '../components/ui/Input';
// import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/Dialog';
// import { Label } from '../components/ui/Label';
// import { Textarea } from '../components/ui/Textarea';
// import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/Tabs';
// import { Switch } from '../components/ui/Switch';
// import api from "../api/axios";
// import toast from "react-hot-toast";
// import ConfirmDialog from "../components/ui/ConfirmDialog";




// export default function CMS() {
//   const [homeCarousel, setHomeCarousel] = useState([]);
//   const [about, setAbout] = useState(null);
//   const [heroTitle, setHeroTitle] = useState("");
//   const [newHighlight, setNewHighlight] = useState("");
//   const [loadingHero, setLoadingHero] = useState(false);
//   const [loadingHighlight, setLoadingHighlight] = useState(false);
//   const [loadingVideo, setLoadingVideo] = useState(false);
//   const [loadingKnowMore, setLoadingKnowMore] = useState(false);
//   const [loadingBanner, setLoadingBanner] = useState(false);
//   const [confirmOpen, setConfirmOpen] = useState(false);
//   const [confirmAction, setConfirmAction] = useState(null);
//   const [confirmLoading, setConfirmLoading] = useState(false);



//   const [blogs, setBlogs] = useState([]);
//   const [categories, setCategories] = useState([]);
//   const [blogLoading, setBlogLoading] = useState(false);
//   const [blogSaving, setBlogSaving] = useState(false);

//   const [blogForm, setBlogForm] = useState({
//     title: "",
//     description: "",
//     content: "",
//     category: "",
//     tags: "",
//     readTime: 5,
//     isFeatured: false,
//     author: "",
//     coverImage: null,
//     imagePreview: ""
//   });

//   const resetBlogForm = () => {
//     setBlogForm({
//       title: "",
//       description: "",
//       content: "",
//       category: "",
//       tags: "",
//       readTime: 5,
//       isFeatured: false,
//       author: "",
//       coverImage: null,
//       imagePreview: ""
//     });
//   };

//   const [videos, setVideos] = useState([]);
//   const [videoLoading, setVideoLoading] = useState(false);
//   const [videoSaving, setVideoSaving] = useState(false);

//   const [videoForm, setVideoForm] = useState({
//     title: "",
//     description: "",
//     videoFile: null,
//     videoPreview: ""
//   });



//   const [editingBlog, setEditingBlog] = useState(null);
//   // const [homeVideos, setHomeVideos] = useState(initialHomeVideos);

//   const [isHomeCarouselDialogOpen, setIsHomeCarouselDialogOpen] = useState(false);
//   const [isBlogDialogOpen, setIsBlogDialogOpen] = useState(false);
//   const [isHomeVideosDialogOpen, setIsHomeVideosDialogOpen] = useState(false);


//   const [knowMore, setKnowMore] = useState({
//     sectionTitle: "",
//     heading: "",
//     imageHeading: "",
//     description: "",
//     image: "",
//     imageFile: null,
//     imagePreview: ""
//   });


//   const [homeCarouselForm, setHomeCarouselForm] = useState({
//     title: '',
//     description: '',
//     image: null,
//     imagePreview: '',
//     active: true,
//   });

//   // FAQ STATES
//   const [faqs, setFaqs] = useState([]);
//   const [faqForm, setFaqForm] = useState({
//     question: "",
//     answer: "",
//   });
//   const [editingFaq, setEditingFaq] = useState(null);
//   const [faqLoading, setFaqLoading] = useState(false);
//   const [faqDialogOpen, setFaqDialogOpen] = useState(false);


//   // const [homeVideosForm, setHomeVideosForm] = useState({
//   //   videoFile: null,
//   //   videoPreview: '',
//   //   active: true,
//   // });

//   // File upload handler
//   const handleFileUpload = (event, setForm, formKey, previewKey) => {
//     const file = event.target.files[0];
//     if (file) {
//       const reader = new FileReader();
//       reader.onloadend = () => {
//         setForm(prev => ({
//           ...prev,
//           [formKey]: file,
//           [previewKey]: reader.result
//         }));
//       };
//       reader.readAsDataURL(file);
//     }
//   };

//   // Remove uploaded file
//   const handleRemoveFile = (setForm, formKey, previewKey) => {
//     setForm(prev => ({
//       ...prev,
//       [formKey]: null,
//       [previewKey]: ''
//     }));
//   };

//   const openConfirm = (action) => {
//     setConfirmAction(() => action);
//     setConfirmOpen(true);
//   };


//   // Home Carousel Functions

//   const handleAddHomeCarousel = async () => {
//     if (!homeCarouselForm.image) {
//       toast.error("Please select an image");
//       return;
//     }

//     try {
//       setLoadingBanner(true);

//       const formData = new FormData();
//       formData.append("image", homeCarouselForm.image);

//       const { data } = await api.post(
//         "/api/hero-banners/create-hero",
//         formData,
//         { headers: { "Content-Type": "multipart/form-data" } }
//       );

//       setHomeCarousel(prev => [...prev, data]);
//       resetHomeCarouselForm();
//       setIsHomeCarouselDialogOpen(false);

//       toast.success("Banner uploaded successfully");
//     } catch (err) {
//       toast.error("Upload failed");
//     } finally {
//       setLoadingBanner(false);
//     }
//   };


//   useEffect(() => {
//     fetchHeroBanners();
//   }, []);

//   const fetchHeroBanners = async () => {
//     try {
//       const { data } = await api.get("api/hero-banners/admin");
//       setHomeCarousel(data);
//     } catch (err) {
//       console.error(err);
//     }
//   };



//   const handleDeleteHomeCarousel = (id) => {
//     openConfirm(async () => {
//       try {
//         setConfirmLoading(true);
//         await api.delete(`/api/hero-banners/${id}`);
//         setHomeCarousel(prev =>
//           prev.filter(b => b._id !== id)
//         );
//         toast.success("Banner deleted");
//       } catch {
//         toast.error("Delete failed");
//       } finally {
//         setConfirmLoading(false);
//         setConfirmOpen(false);
//       }
//     });
//   };



//   const moveHomeCarouselSlide = async (id, direction) => {
//     const index = homeCarousel.findIndex(b => b._id === id);
//     if (index === -1) return;

//     const updated = [...homeCarousel];

//     if (direction === "up" && index > 0) {
//       [updated[index], updated[index - 1]] =
//         [updated[index - 1], updated[index]];
//     }

//     if (direction === "down" && index < updated.length - 1) {
//       [updated[index], updated[index + 1]] =
//         [updated[index + 1], updated[index]];
//     }

//     // assign new order
//     const reordered = updated.map((b, i) => ({
//       ...b,
//       order: i + 1,
//     }));

//     setHomeCarousel(reordered);

//     try {
//       await Promise.all(
//         reordered.map(b =>
//           api.put(`/api/hero-banners/${b._id}`, { order: b.order })
//         )
//       );
//     } catch {
//       toast.error("Order update failed");
//     }
//   };


//   const resetHomeCarouselForm = () => {
//     setHomeCarouselForm({
//       title: '',
//       description: '',
//       image: null,
//       imagePreview: '',
//       active: true,
//     });
//   };






//   // About Us Functions
//   useEffect(() => {
//     fetchAbout();
//   }, []);

//   const fetchAbout = async () => {
//     try {
//       const { data } = await api.get("/api/aboutus");
//       setAbout(data);
//     } catch (err) {
//       console.error(err);
//     }
//   };

//   useEffect(() => {
//     if (about?.heroTitle) {
//       setHeroTitle(about.heroTitle);
//     }
//   }, [about]);

//   const handleSaveHeroTitle = async () => {
//     try {
//       const { data } = await api.put("/api/aboutus/hero-title", {
//         heroTitle,
//       });

//       toast.success(data.message);
//       fetchAbout();
//     } catch (err) {
//       toast.error(err.response?.data?.message || "Error saving");
//     }
//   };

//   const handleAddHighlight = async () => {
//     if (!newHighlight.trim()) return;

//     try {
//       await api.post("/api/aboutus/highlight", {
//         text: newHighlight,
//       });

//       toast.success("Highlight added");
//       setNewHighlight("");
//       fetchAbout();
//     } catch {
//       toast.error("Error adding highlight");
//     }
//   };

//   const handleDeleteHighlight = async (id) => {
//     try {
//       await api.delete(`/api/aboutus/highlight/${id}`);
//       toast.success("Deleted");
//       fetchAbout();
//     } catch {
//       toast.error("Error deleting");
//     }
//   };

//   const handleAddVideo = async (file) => {
//     if (!file) return;

//     const formData = new FormData();
//     formData.append("video", file);

//     try {
//       setLoadingVideo(true);

//       await api.post("/api/aboutus/video", formData);

//       toast.success("Video uploaded");
//       fetchAbout();
//     } catch {
//       toast.error("Upload failed");
//     } finally {
//       setLoadingVideo(false);
//     }
//   };



//   const handleDeleteVideo = async (id) => {
//     try {
//       await api.delete(`/api/aboutus/video/${id}`);
//       toast.success("Deleted");
//       fetchAbout();
//     } catch {
//       toast.error("Error deleting");
//     }
//   };


//   const handleSaveKnowMore = async () => {
//     const formData = new FormData();
//     formData.append("sectionTitle", knowMore.sectionTitle);
//     formData.append("heading", knowMore.heading);
//     formData.append("imageHeading", knowMore.imageHeading);
//     formData.append("description", knowMore.description);

//     if (knowMore.imageFile) {
//       formData.append("image", knowMore.imageFile);
//     }

//     try {
//       setLoadingKnowMore(true);

//       await api.put("/api/aboutus/know-more", formData);

//       toast.success("Updated");
//       fetchAbout();
//     } catch {
//       toast.error("Error updating");
//     } finally {
//       setLoadingKnowMore(false);
//     }
//   };



//   const handleDeleteKnowMoreImage = async () => {
//     await api.delete("/api/aboutus/know-more/image");
//     fetchAbout();
//   };

//   useEffect(() => {
//     if (about?.knowMore) {
//       setKnowMore({
//         sectionTitle: about.knowMore.sectionTitle || "",
//         heading: about.knowMore.heading || "",
//         imageHeading: about.knowMore.imageHeading || "",
//         description: about.knowMore.description || "",
//         image: about.knowMore.image || "",
//         imageFile: null,
//         imagePreview: about.knowMore.image || ""
//       });
//     }
//   }, [about]);






//   // Blog Functions
//   useEffect(() => {
//     fetchCategories();
//     fetchBlogs();
//   }, []);

//   const fetchCategories = async () => {
//     try {
//       const { data } = await api.get("/api/blog-categories");
//       setCategories(data);
//     } catch (err) {
//       toast.error("Failed to load categories");
//     }
//   };

//   const fetchBlogs = async () => {
//     try {
//       setBlogLoading(true);
//       const { data } = await api.get("/api/blogs");
//       setBlogs(data);
//     } catch {
//       toast.error("Failed to load blogs");
//     } finally {
//       setBlogLoading(false);
//     }
//   };

//   const handleCreateBlog = async () => {
//     try {
//       setBlogSaving(true);

//       const formData = new FormData();
//       Object.keys(blogForm).forEach((key) => {
//         if (key === "coverImage") {
//           if (blogForm.coverImage)
//             formData.append("coverImage", blogForm.coverImage);
//         } else {
//           formData.append(key, blogForm[key]);
//         }
//       });

//       await api.post("/api/blogs", formData);

//       toast.success("Blog created");
//       resetBlogForm();
//       setIsBlogDialogOpen(false);
//       fetchBlogs();

//     } catch {
//       toast.error("Create failed");
//     } finally {
//       setBlogSaving(false);
//     }
//   };

//   const handleUpdateBlog = async () => {
//     try {
//       setBlogSaving(true);

//       const formData = new FormData();
//       Object.keys(blogForm).forEach((key) => {
//         if (key === "coverImage") {
//           if (blogForm.coverImage)
//             formData.append("coverImage", blogForm.coverImage);
//         } else {
//           formData.append(key, blogForm[key]);
//         }
//       });

//       await api.put(`/api/blogs/${editingBlog._id}`, formData);

//       toast.success("Blog updated");
//       setEditingBlog(null);
//       resetBlogForm();
//       setIsBlogDialogOpen(false);
//       fetchBlogs();

//     } catch {
//       toast.error("Update failed");
//     } finally {
//       setBlogSaving(false);
//     }
//   };

//   const handleDeleteBlog = (id) => {
//     openConfirm(async () => {
//       try {
//         setConfirmLoading(true);
//         await api.delete(`/api/blogs/${id}`);
//         toast.success("Blog deleted successfully");
//         fetchBlogs();
//       } catch {
//         toast.error("Delete failed");
//       } finally {
//         setConfirmLoading(false);
//         setConfirmOpen(false);
//       }
//     });
//   };






//   // Home Videos Functions
//   useEffect(() => {
//     fetchVideos();
//   }, []);

//   const fetchVideos = async () => {
//     try {
//       setVideoLoading(true);

//       // IMPORTANT: add ?admin=true
//       const { data } = await api.get("/api/videos?admin=true");

//       setVideos(data);
//     } catch {
//       toast.error("Failed to load videos");
//     } finally {
//       setVideoLoading(false);
//     }
//   };


//   const handleUploadVideo = async () => {
//     if (!videoForm.videoFile) {
//       toast.error("Please select a video");
//       return;
//     }

//     try {
//       setVideoSaving(true);

//       const formData = new FormData();
//       formData.append("title", videoForm.title);
//       formData.append("description", videoForm.description);
//       formData.append("video", videoForm.videoFile);

//       await api.post("/api/videos", formData);

//       toast.success("Video uploaded");
//       setVideoForm({
//         title: "",
//         description: "",
//         videoFile: null,
//         videoPreview: ""
//       });
//       fetchVideos();

//     } catch {
//       toast.error("Upload failed");
//     } finally {
//       setVideoSaving(false);
//     }
//   };

//   const handleToggleVideo = async (id) => {
//     try {
//       await api.put(`/api/videos/${id}/toggle`);
//       fetchVideos();
//     } catch {
//       toast.error("Failed to update status");
//     }
//   };


//   const handleDeleteVideoCMS = (id) => {
//     openConfirm(async () => {
//       try {
//         setConfirmLoading(true);
//         await api.delete(`/api/videos/${id}`);
//         toast.success("Deleted successfully");
//         fetchVideos();
//       } catch {
//         toast.error("Delete failed");
//       } finally {
//         setConfirmLoading(false);
//         setConfirmOpen(false);
//       }
//     });
//   };

//   /* ================= FAQ FUNCTIONS ================= */

//   const fetchFaqs = async () => {
//     try {
//       const { data } = await api.get("/api/faqs/admin");
//       setFaqs(data);
//     } catch {
//       toast.error("Failed to load FAQs");
//     }
//   };

//   useEffect(() => {
//     fetchFaqs();
//   }, []);

//   const handleSaveFaq = async () => {
//     try {
//       setFaqLoading(true);

//       if (editingFaq) {
//         await api.put(`/api/faqs/${editingFaq._id}`, faqForm);
//         toast.success("FAQ updated");
//       } else {
//         await api.post("/api/faqs", faqForm);
//         toast.success("FAQ added");
//       }

//       setFaqForm({ question: "", answer: "" });
//       setEditingFaq(null);
//       setFaqDialogOpen(false);
//       fetchFaqs();
//     } catch {
//       toast.error("Save failed");
//     } finally {
//       setFaqLoading(false);
//     }
//   };

//   const handleDeleteFaq = (id) => {
//     openConfirm(async () => {
//       try {
//         setConfirmLoading(true);
//         await api.delete(`/api/faqs/${id}`);
//         toast.success("FAQ deleted");
//         fetchFaqs();
//       } catch {
//         toast.error("Delete failed");
//       } finally {
//         setConfirmLoading(false);
//         setConfirmOpen(false);
//       }
//     });
//   };




//   return (
//     <div className="space-y-6">
//       <Tabs defaultValue="homeCarousel" className="w-full">
//         <TabsList className="grid w-full grid-cols-5">
//           <TabsTrigger value="homeCarousel">Home Carousel</TabsTrigger>
//           <TabsTrigger value="about">About Us</TabsTrigger>
//           <TabsTrigger value="blog">Blog</TabsTrigger>
//           <TabsTrigger value="homeVideos">Home Videos</TabsTrigger>
//           <TabsTrigger value="faq">FAQ</TabsTrigger>
//         </TabsList>

//         {/* Home Carousel Tab - No Edit Option */}
//         <TabsContent value="homeCarousel" className="space-y-4">
//           <div className="flex justify-between items-center">
//             <h3 className="text-lg font-semibold">Manage Home Carousel Slides</h3>
//             <Dialog open={isHomeCarouselDialogOpen} onOpenChange={setIsHomeCarouselDialogOpen}>
//               <DialogTrigger asChild>
//                 <Button className="bg-blue-600 hover:bg-blue-700 text-white">
//                   <Plus size={20} className="mr-2" />
//                   Add Slide
//                 </Button>
//               </DialogTrigger>
//               <DialogContent className="bg-[#2a2a2a] border-gray-700 text-white max-w-md max-h-[90vh] overflow-y-auto">
//                 <DialogHeader>
//                   <DialogTitle>Add Home Carousel Slide</DialogTitle>
//                 </DialogHeader>
//                 <div className="space-y-4 py-4">
//                   {/* <div>
//                     <Label>Title</Label>
//                     <Input
//                       className="bg-gray-800 border-gray-700 text-white"
//                       value={homeCarouselForm.title}
//                       onChange={(e) => setHomeCarouselForm({ ...homeCarouselForm, title: e.target.value })}
//                       placeholder="Enter slide title"
//                     />
//                   </div> */}
//                   {/* <div>
//                     <Label>Description</Label>
//                     <Textarea
//                       className="bg-gray-800 border-gray-700 text-white"
//                       value={homeCarouselForm.description}
//                       onChange={(e) => setHomeCarouselForm({ ...homeCarouselForm, description: e.target.value })}
//                       placeholder="Enter description"
//                     />
//                   </div> */}
//                   <div>
//                     <Label>Image</Label>
//                     {homeCarouselForm.imagePreview ? (
//                       <div className="relative mt-2">
//                         <img
//                           src={homeCarouselForm.imagePreview}
//                           alt="Preview"
//                           className="w-full h-48 object-cover rounded-lg"
//                         />
//                         <button
//                           type="button"
//                           onClick={() => handleRemoveFile(setHomeCarouselForm, 'image', 'imagePreview')}
//                           className="absolute top-2 right-2 bg-red-600 text-white p-1 rounded-full"
//                         >
//                           <X size={16} />
//                         </button>
//                       </div>
//                     ) : (
//                       <div className="mt-2">
//                         <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-700 border-dashed rounded-lg cursor-pointer bg-gray-800 hover:bg-gray-700">
//                           <div className="flex flex-col items-center justify-center pt-5 pb-6">
//                             <Upload className="w-8 h-8 mb-2 text-gray-400" />
//                             <p className="mb-2 text-sm text-gray-400">Click to upload image</p>
//                             <p className="text-xs text-gray-500">PNG, JPG, GIF up to 10MB</p>
//                           </div>
//                           <input
//                             type="file"
//                             className="hidden"
//                             accept="image/*"
//                             onChange={(e) => handleFileUpload(e, setHomeCarouselForm, 'image', 'imagePreview')}
//                           />
//                         </label>
//                       </div>
//                     )}
//                   </div>
//                   <div className="flex items-center justify-between">
//                     <Label>Active</Label>
//                     <Switch
//                       checked={homeCarouselForm.active}
//                       onCheckedChange={(checked) => setHomeCarouselForm({ ...homeCarouselForm, active: checked })}
//                     />
//                   </div>
//                   <Button
//                     onClick={handleAddHomeCarousel}
//                     disabled={loadingBanner}
//                     className="w-full bg-blue-600 hover:bg-blue-700 text-white"
//                   >
//                     {loadingBanner ? "Uploading..." : "Add Slide"}
//                   </Button>
//                 </div>
//               </DialogContent>
//             </Dialog>
//           </div>

//           <div className="space-y-3">
//             {homeCarousel.map((slide, index) => (
//               <div key={slide._id} className="bg-[#2a2a2a] rounded-lg shadow-sm p-4 flex gap-4 border border-gray-700">
//                 <div className="w-32 h-20 rounded-md overflow-hidden flex-shrink-0">
//                   <img
//                     src={slide?.image?.url}
//                     alt="Hero Banner"
//                     className="w-full h-full object-cover"
//                   />

//                 </div>
//                 <div className="flex-1">
//                   <div className="flex items-start justify-between">
//                     {/* <div>
//                       <h4 className="font-semibold text-white mb-1">{slide.title}</h4>
//                       <p className="text-sm text-gray-300">{slide.description}</p>
//                     </div> */}
//                     <span
//                       className={`px-2 py-1 text-xs font-medium rounded-full ${slide.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
//                         }`}
//                     >
//                       {slide.isActive ? 'Active' : 'Inactive'}
//                     </span>
//                   </div>
//                 </div>
//                 <div className="flex flex-col gap-2">
//                   <button
//                     onClick={() => moveHomeCarouselSlide(slide._id, 'up')}
//                     disabled={index === 0}
//                     className="p-1 text-gray-300 hover:bg-gray-700 rounded disabled:opacity-30 disabled:cursor-not-allowed"
//                   >
//                     <MoveUp size={18} />
//                   </button>
//                   <button
//                     onClick={() => moveHomeCarouselSlide(slide._id, 'down')}
//                     disabled={index === homeCarousel.length - 1}
//                     className="p-1 text-gray-300 hover:bg-gray-700 rounded disabled:opacity-30 disabled:cursor-not-allowed"
//                   >
//                     <MoveDown size={18} />
//                   </button>
//                   <button
//                     onClick={() => handleDeleteHomeCarousel(slide._id)}
//                     className="p-1 text-red-400 hover:bg-red-900 rounded"
//                   >
//                     <Trash2 size={18} />
//                   </button>
//                 </div>
//               </div>
//             ))}
//           </div>
//         </TabsContent>





//         {/* About Us Tab */}

//         <TabsContent value="about" className="space-y-6">
//           {/* HERO TITLE CARD */}
//           <div className="bg-[#2a2a2a] rounded-lg border border-gray-700 p-6">
//             <div className="flex items-center gap-3 mb-4">
//               <Users className="text-blue-400" size={20} />
//               <h4 className="text-lg font-semibold text-white">Hero Title</h4>
//             </div>

//             <Input
//               value={heroTitle}
//               onChange={(e) => setHeroTitle(e.target.value)}
//               className="bg-gray-800 border-gray-700 text-white"
//               placeholder="Enter Hero Title"
//             />

//             <Button
//               onClick={handleSaveHeroTitle}
//               className="mt-4 bg-blue-600 hover:bg-blue-700 text-white"
//             >
//               Save Changes
//             </Button>
//           </div>



//           {/* HIGHLIGHTS CARD */}
//           <div className="bg-[#2a2a2a] rounded-lg border border-gray-700 p-6">
//             <div className="flex items-center gap-3 mb-4">
//               <Tag className="text-blue-400" size={20} />
//               <h4 className="text-lg font-semibold text-white">Highlights</h4>
//             </div>

//             <div className="flex gap-2 mb-4">
//               <Input
//                 value={newHighlight}
//                 onChange={(e) => setNewHighlight(e.target.value)}
//                 className="bg-gray-800 border-gray-700 text-white"
//                 placeholder="Add new highlight"
//               />
//               <Button onClick={handleAddHighlight} className="bg-blue-600">
//                 Add
//               </Button>
//             </div>

//             <div className="space-y-2">
//               {about?.highlights?.map((h) => (
//                 <div
//                   key={h._id}
//                   className="flex items-center justify-between bg-gray-800 p-3 rounded-md"
//                 >
//                   <span className="text-gray-300">{h.text}</span>
//                   <button
//                     onClick={() => handleDeleteHighlight(h._id)}
//                     className="text-red-400 hover:text-red-600"
//                   >
//                     <Trash2 size={16} />
//                   </button>
//                 </div>
//               ))}
//             </div>
//           </div>



//           {/* VIDEOS CARD */}
//           <div className="bg-[#2a2a2a] rounded-lg border border-gray-700 p-6">
//             <div className="flex items-center gap-3 mb-4">
//               <Film className="text-blue-400" size={20} />
//               <h4 className="text-lg font-semibold text-white">About Videos</h4>
//             </div>

//             <label className="relative flex flex-col items-center justify-center w-full h-32 border-2 border-gray-700 border-dashed rounded-lg cursor-pointer bg-gray-800 hover:bg-gray-700 mb-4">

//               {loadingVideo && (
//                 <div className="absolute inset-0 bg-black/70 flex items-center justify-center rounded-lg">
//                   <span className="text-white animate-pulse">Uploading...</span>
//                 </div>
//               )}

//               <Film className="w-8 h-8 mb-2 text-gray-400" />
//               <p className="text-sm text-gray-400">Click to upload video</p>

//               <input
//                 type="file"
//                 hidden
//                 disabled={loadingVideo}
//                 accept="video/*"
//                 onChange={(e) => handleAddVideo(e.target.files[0])}
//               />
//             </label>


//             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
//               {about?.videos?.map((v) => (
//                 <div
//                   key={v._id}
//                   className="relative bg-gray-800 rounded-lg overflow-hidden"
//                 >
//                   <video
//                     src={v.videoUrl}
//                     controls
//                     className="w-full h-48 object-cover"
//                   />

//                   <button
//                     onClick={() => handleDeleteVideo(v._id)}
//                     className="absolute top-2 right-2 bg-red-600 p-1 rounded-full"
//                   >
//                     <Trash2 size={14} />
//                   </button>
//                 </div>
//               ))}
//             </div>
//           </div>



//           {/* KNOW MORE CARD */}
//           <div className="bg-[#2a2a2a] rounded-lg border border-gray-700 p-6 space-y-4">
//             <div className="flex items-center gap-3 mb-2">
//               <ImageIcon className="text-blue-400" size={20} />
//               <h4 className="text-lg font-semibold text-white">Know More Section</h4>
//             </div>

//             <Input
//               placeholder="Section Title"
//               value={knowMore.sectionTitle}
//               onChange={(e) =>
//                 setKnowMore({ ...knowMore, sectionTitle: e.target.value })
//               }
//               className="bg-gray-800 border-gray-700 text-white"
//             />

//             {/* <Input
//               placeholder="Heading"
//               value={knowMore.heading}
//               onChange={(e) =>
//                 setKnowMore({ ...knowMore, heading: e.target.value })
//               }
//               className="bg-gray-800 border-gray-700 text-white"
//             /> */}

//             <Input
//               placeholder="Image Heading (Text inside image)"
//               value={knowMore.imageHeading}
//               onChange={(e) =>
//                 setKnowMore({ ...knowMore, imageHeading: e.target.value })
//               }
//               className="bg-gray-800 border-gray-700 text-white"
//             />

//             <Textarea
//               placeholder="Description"
//               rows={4}
//               value={knowMore.description}
//               onChange={(e) =>
//                 setKnowMore({ ...knowMore, description: e.target.value })
//               }
//               className="bg-gray-800 border-gray-700 text-white"
//             />

//             {/* EXISTING IMAGE */}
//             {knowMore.imagePreview && (
//               <div className="relative w-full">
//                 <img
//                   src={knowMore.imagePreview}
//                   alt="Know More Preview"
//                   className="w-full max-h-[400px] object-contain rounded-lg bg-gray-800"
//                 />

//                 <button
//                   onClick={handleDeleteKnowMoreImage}
//                   className="absolute top-2 right-2 bg-red-600 p-1 rounded-full"
//                 >
//                   <Trash2 size={14} />
//                 </button>
//               </div>
//             )}


//             {/* UPLOAD IMAGE */}
//             <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-700 border-dashed rounded-lg cursor-pointer bg-gray-800 hover:bg-gray-700">
//               <Upload className="w-6 h-6 text-gray-400 mb-2" />
//               <span className="text-sm text-gray-400">Upload Image</span>
//               <input
//                 type="file"
//                 hidden
//                 accept="image/*"
//                 onChange={(e) => {
//                   const file = e.target.files[0];
//                   if (!file) return;

//                   const reader = new FileReader();
//                   reader.onloadend = () => {
//                     setKnowMore({
//                       ...knowMore,
//                       imageFile: file,
//                       imagePreview: reader.result
//                     });
//                   };
//                   reader.readAsDataURL(file);
//                 }}
//               />
//             </label>

//             <Button
//               onClick={handleSaveKnowMore}
//               disabled={loadingKnowMore}
//               className="bg-blue-600 hover:bg-blue-700 text-white"
//             >
//               {loadingKnowMore ? "Processing..." : "Save Know More"}
//             </Button>

//           </div>

//         </TabsContent>







//         {/* Blog Tab */}
//         <TabsContent value="blog" className="space-y-6">

//           <div className="flex justify-between items-center">
//             <h3 className="text-lg font-semibold">Manage Blogs</h3>

//             <Dialog
//               open={isBlogDialogOpen}
//               onOpenChange={(open) => {
//                 setIsBlogDialogOpen(open);

//                 if (!open) {
//                   setEditingBlog(null);
//                   resetBlogForm();
//                 }
//               }}
//             >
//               <DialogTrigger asChild>
//                 <Button className="bg-blue-600 hover:bg-blue-700">
//                   + Add Blog
//                 </Button>
//               </DialogTrigger>

//               <DialogContent className="bg-[#2a2a2a] border-gray-700 text-white max-w-2xl max-h-[90vh] overflow-y-auto">
//                 <DialogHeader>
//                   <DialogTitle>
//                     {editingBlog ? "Edit Blog" : "Create Blog"}
//                   </DialogTitle>
//                 </DialogHeader>

//                 <div className="space-y-4 py-4">

//                   <Input
//                     placeholder="Title"
//                     className="bg-gray-800"
//                     value={blogForm.title}
//                     onChange={(e) =>
//                       setBlogForm({ ...blogForm, title: e.target.value })
//                     }
//                   />

//                   <Textarea
//                     placeholder="Short Description"
//                     className="bg-gray-800"
//                     value={blogForm.description}
//                     onChange={(e) =>
//                       setBlogForm({ ...blogForm, description: e.target.value })
//                     }
//                   />

//                   <Textarea
//                     placeholder="Full Content (HTML)"
//                     className="bg-gray-800"
//                     rows={6}
//                     value={blogForm.content}
//                     onChange={(e) =>
//                       setBlogForm({ ...blogForm, content: e.target.value })
//                     }
//                   />

//                   <select
//                     className="bg-gray-800 p-2 rounded w-full"
//                     value={blogForm.category}
//                     onChange={(e) =>
//                       setBlogForm({ ...blogForm, category: e.target.value })
//                     }
//                   >
//                     <option value="">Select Category</option>
//                     {categories.map((cat) => (
//                       <option key={cat._id} value={cat._id}>
//                         {cat.name}
//                       </option>
//                     ))}
//                   </select>

//                   <Input
//                     placeholder="Tags (comma separated)"
//                     className="bg-gray-800"
//                     value={blogForm.tags}
//                     onChange={(e) =>
//                       setBlogForm({ ...blogForm, tags: e.target.value })
//                     }
//                   />

//                   <Input
//                     type="number"
//                     placeholder="Read Time (minutes)"
//                     className="bg-gray-800"
//                     value={blogForm.readTime}
//                     onChange={(e) =>
//                       setBlogForm({ ...blogForm, readTime: e.target.value })
//                     }
//                   />

//                   <Input
//                     placeholder="Author"
//                     className="bg-gray-800"
//                     value={blogForm.author}
//                     onChange={(e) =>
//                       setBlogForm({ ...blogForm, author: e.target.value })
//                     }
//                   />

//                   <div>
//                     <Label>Cover Image</Label>

//                     {blogForm.imagePreview && (
//                       <img
//                         src={blogForm.imagePreview}
//                         className="w-full h-60 object-cover rounded mt-2"
//                       />
//                     )}

//                     <input
//                       type="file"
//                       className="mt-2 cursor-pointer"
//                       onChange={(e) => {
//                         const file = e.target.files[0];
//                         if (!file) return;

//                         const reader = new FileReader();
//                         reader.onloadend = () => {
//                           setBlogForm({
//                             ...blogForm,
//                             coverImage: file,
//                             imagePreview: reader.result
//                           });
//                         };
//                         reader.readAsDataURL(file);
//                       }}
//                     />
//                   </div>


//                   <div className="flex items-center justify-between bg-gradient-to-r from-gray-800 to-gray-900 border border-gray-600 p-4 rounded-lg">
//                     <div>
//                       <p className="text-white font-semibold text-sm">Featured Blog</p>
//                       <p className="text-xs text-gray-400">
//                         Highlight this blog on homepage
//                       </p>
//                     </div>

//                     <Switch
//                       checked={blogForm.isFeatured}
//                       onCheckedChange={(checked) =>
//                         setBlogForm({ ...blogForm, isFeatured: checked })
//                       }
//                       className="data-[state=checked]:bg-yellow-500 data-[state=unchecked]:bg-gray-600"
//                     />
//                   </div>

//                   <Button
//                     disabled={blogSaving}
//                     onClick={editingBlog ? handleUpdateBlog : handleCreateBlog}
//                     className="w-full bg-blue-600"
//                   >
//                     {blogSaving
//                       ? "Processing..."
//                       : editingBlog
//                         ? "Update Blog"
//                         : "Create Blog"}
//                   </Button>

//                 </div>
//               </DialogContent>
//             </Dialog>
//           </div>

//           {blogLoading ? (
//             <div className="text-center py-20">Loading...</div>
//           ) : (
//             <div className="grid md:grid-cols-2 gap-6">
//               {blogs.map((blog) => (
//                 <div
//                   key={blog._id}
//                   className="bg-[#2a2a2a] rounded-xl border border-gray-700 overflow-hidden"
//                 >
//                   <img
//                     src={blog.coverImage}
//                     className="h-48 w-full object-cover"
//                   />

//                   <div className="p-4 space-y-2">
//                     <h4 className="font-semibold">{blog.title}</h4>
//                     <p className="text-sm text-gray-400 line-clamp-2">
//                       {blog.description}
//                     </p>

//                     <div className="flex justify-between items-center">
//                       <span className="text-xs text-blue-400">
//                         {blog.category?.name}
//                       </span>
//                       {blog.isFeatured && (
//                         <span className="text-xs bg-blue-600 px-2 py-1 rounded">
//                           ⭐ Featured
//                         </span>
//                       )}


//                     </div>

//                     <div className="flex gap-2 mt-3">
//                       <Button
//                         size="sm"
//                         onClick={() => {
//                           setEditingBlog(blog);
//                           setBlogForm({
//                             ...blog,
//                             tags: blog.tags.join(", "),
//                             imagePreview: blog.coverImage
//                           });
//                           setIsBlogDialogOpen(true);
//                         }}
//                       >
//                         Edit
//                       </Button>

//                       <Button
//                         size="sm"
//                         variant="destructive"
//                         onClick={() => handleDeleteBlog(blog._id)}
//                       >
//                         Delete
//                       </Button>
//                     </div>
//                   </div>
//                 </div>
//               ))}
//             </div>
//           )}
//         </TabsContent>





//         {/* Home Videos Tab - No Edit Option */}
//         <TabsContent value="homeVideos" className="space-y-6">

//           <div className="flex justify-between items-center">
//             <h3 className="text-lg font-semibold">Manage Videos</h3>

//             <Dialog open={isHomeVideosDialogOpen} onOpenChange={setIsHomeVideosDialogOpen}>
//               <DialogTrigger asChild>
//                 <Button className="bg-blue-600 hover:bg-blue-700">
//                   + Upload Video
//                 </Button>
//               </DialogTrigger>

//               <DialogContent className="bg-[#2a2a2a] border-gray-700 text-white max-w-xl max-h-[90vh] overflow-y-auto">
//                 <DialogHeader>
//                   <DialogTitle>Upload Video</DialogTitle>
//                 </DialogHeader>

//                 <div className="space-y-4 py-4">

//                   {/* <Input
//             placeholder="Title"
//             className="bg-gray-800"
//             value={videoForm.title}
//             onChange={(e) =>
//               setVideoForm({ ...videoForm, title: e.target.value })
//             }
//           /> */}

//                   {/* <Textarea
//             placeholder="Description"
//             className="bg-gray-800"
//             value={videoForm.description}
//             onChange={(e) =>
//               setVideoForm({ ...videoForm, description: e.target.value })
//             }
//           /> */}

//                   {videoForm.videoPreview && (
//                     <video
//                       src={videoForm.videoPreview}
//                       className="w-full h-56 object-cover rounded"
//                       controls
//                     />
//                   )}

//                   <input
//                     className='cursor-pointer'
//                     type="file"
//                     accept="video/*"
//                     onChange={(e) => {
//                       const file = e.target.files[0];
//                       if (!file) return;

//                       const reader = new FileReader();
//                       reader.onloadend = () => {
//                         setVideoForm({
//                           ...videoForm,
//                           videoFile: file,
//                           videoPreview: reader.result
//                         });
//                       };
//                       reader.readAsDataURL(file);
//                     }}
//                   />

//                   <Button
//                     disabled={videoSaving}
//                     onClick={handleUploadVideo}
//                     className="w-full bg-blue-600"
//                   >
//                     {videoSaving ? "Uploading..." : "Upload Video"}
//                   </Button>

//                 </div>
//               </DialogContent>
//             </Dialog>
//           </div>


//           {videoLoading ? (
//             <div className="text-center py-20">Loading...</div>
//           ) : (
//             <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">

//               {videos.map((video) => (
//                 <div
//                   key={video._id}
//                   className="bg-[#2a2a2a] rounded-xl border border-gray-700 overflow-hidden relative"
//                 >

//                   {/* VIDEO */}
//                   <video
//                     src={video.videoUrl}
//                     className="h-48 w-full object-cover"
//                     controls
//                   />

//                   {/* DELETE BUTTON */}
//                   <button
//                     onClick={() => handleDeleteVideoCMS(video._id)}
//                     className="absolute top-2 right-2 bg-red-600 hover:bg-red-700 p-2 rounded-full"
//                   >
//                     <Trash2 size={16} className="text-white" />
//                   </button>

//                   {/* STATUS SECTION */}
//                   <div className="p-4 flex items-center justify-between">

//                     <span
//                       className={`text-xs px-3 py-1 rounded-full font-semibold ${video.isActive
//                         ? "bg-green-600 text-white"
//                         : "bg-gray-600 text-white"
//                         }`}
//                     >
//                       {video.isActive ? "ACTIVE" : "INACTIVE"}
//                     </span>

//                     <Button
//                       size="sm"
//                       onClick={() => handleToggleVideo(video._id)}
//                       className={
//                         video.isActive
//                           ? "bg-yellow-600 hover:bg-yellow-700 text-white"
//                           : "bg-green-600 hover:bg-green-700 text-white"
//                       }
//                     >
//                       {video.isActive ? "Deactivate" : "Activate"}
//                     </Button>

//                   </div>

//                 </div>
//               ))}
//             </div>
//           )}
//         </TabsContent>

//         {/* ================= FAQ TAB ================= */}
//         <TabsContent value="faq" className="space-y-6">

//           <div className="flex justify-between items-center">
//             <h3 className="text-lg font-semibold">Manage FAQs</h3>

//             <Dialog 
//               open={faqDialogOpen} 
//               onOpenChange={(open) => {
//                 setFaqDialogOpen(open);
//                 if (!open) {
//                   // Reset both form and editing state when dialog closes
//                   setFaqForm({
//                     question: "",
//                     answer: "",
//                   });
//                   setEditingFaq(null);
//                 }
//               }}
//             >
//               <DialogTrigger asChild>
//                 <Button className="bg-blue-600 hover:bg-blue-700">
//                   <Plus size={18} className="mr-2" />
//                   Add FAQ
//                 </Button>
//               </DialogTrigger>

//               <DialogContent className="bg-[#2a2a2a] border-gray-700 text-white max-w-lg">
//                 <DialogHeader>
//                   <DialogTitle>
//                     {editingFaq ? "Edit FAQ" : "Add FAQ"}
//                   </DialogTitle>
//                 </DialogHeader>

//                 <div className="space-y-4 py-4">
//                   {/* 
//                 <Input
//                   placeholder="Category (e.g. PRODUCT INFORMATION)"
//                   className="bg-gray-800"
//                   value={faqForm.category}
//                   onChange={(e) =>
//                     setFaqForm({ ...faqForm, category: e.target.value })
//                   }
//                 /> */}

//                   <Input
//                     placeholder="Question"
//                     className="bg-gray-800"
//                     value={faqForm.question}
//                     onChange={(e) =>
//                       setFaqForm({ ...faqForm, question: e.target.value })
//                     }
//                   />

//                   <Textarea
//                     placeholder="Answer"
//                     rows={4}
//                     className="bg-gray-800"
//                     value={faqForm.answer}
//                     onChange={(e) =>
//                       setFaqForm({ ...faqForm, answer: e.target.value })
//                     }
//                   />

//                   <Button
//                     disabled={faqLoading}
//                     onClick={handleSaveFaq}
//                     className="w-full bg-blue-600"
//                   >
//                     {faqLoading
//                       ? "Saving..."
//                       : editingFaq
//                         ? "Update FAQ"
//                         : "Add FAQ"}
//                   </Button>

//                 </div>
//               </DialogContent>
//             </Dialog>
//           </div>

//           {/* FAQ LIST */}
//           <div className="space-y-4">
//             {faqs.map((faq) => (
//               <div
//                 key={faq._id}
//                 className="bg-[#2a2a2a] border border-gray-700 rounded-lg p-4"
//               >
//                 <div className="flex justify-between items-start">
//                   <div>
//                     <span className="text-xs text-blue-400 uppercase">
//                       {faq.category}
//                     </span>
//                     <h4 className="font-semibold mt-1">
//                       {faq.question}
//                     </h4>
//                     <p className="text-sm text-gray-400 mt-2">
//                       {faq.answer}
//                     </p>
//                   </div>

//                   <div className="flex gap-2">
//                     <Button
//                       size="sm"
//                       onClick={() => {
//                         setEditingFaq(faq);
//                         setFaqForm({
//                           category: faq.category,
//                           question: faq.question,
//                           answer: faq.answer,
//                         });
//                         setFaqDialogOpen(true);
//                       }}
//                     >
//                       <Edit size={14} />
//                     </Button>

//                     <Button
//                       size="sm"
//                       variant="destructive"
//                       onClick={() => handleDeleteFaq(faq._id)}
//                     >
//                       <Trash2 size={14} />
//                     </Button>
//                   </div>
//                 </div>
//               </div>
//             ))}

//             {faqs.length === 0 && (
//               <div className="text-center text-gray-400 py-10">
//                 No FAQs found
//               </div>
//             )}
//           </div>

//         </TabsContent>
//       </Tabs>



//       <ConfirmDialog
//         open={confirmOpen}
//         onClose={setConfirmOpen}
//         onConfirm={() => confirmAction && confirmAction()}
//         loading={confirmLoading}
//       />

//     </div>
//   );
// }

import React, { useState, useEffect } from 'react';
import { Plus, Edit, Trash2, MoveUp, MoveDown, Image as ImageIcon, Upload, X, ChevronLeft, ChevronRight, Play, FileText, Users, Calendar, Film, Tag, Clock } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/Dialog';
import { Label } from '../components/ui/Label';
import { Textarea } from '../components/ui/Textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/Tabs';
import { Switch } from '../components/ui/Switch';
import api from "../api/axios";
import toast from "react-hot-toast";
import ConfirmDialog from "../components/ui/ConfirmDialog";
import AdminFuelEarnShare from "./AdminFuelEarnShare";
import { AdminPagination } from "./ui/AdminPagination";




export default function CMS() {
  const [homeCarousel, setHomeCarousel] = useState([]);
  const [carouselPage, setCarouselPage] = useState(1);
  const [blogsPage, setBlogsPage] = useState(1);
  const [videosPage, setVideosPage] = useState(1);
  const [faqsPage, setFaqsPage] = useState(1);
  const [cmsPerPage, setCmsPerPage] = useState(6);
  const [about, setAbout] = useState(null);
  const [heroTitle, setHeroTitle] = useState("");
  const [newHighlight, setNewHighlight] = useState("");
  const [loadingHero, setLoadingHero] = useState(false);
  const [loadingHighlight, setLoadingHighlight] = useState(false);
  const [loadingVideo, setLoadingVideo] = useState(false);
  const [loadingKnowMore, setLoadingKnowMore] = useState(false);
  const [loadingBanner, setLoadingBanner] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [confirmLoading, setConfirmLoading] = useState(false);



  const [blogs, setBlogs] = useState([]);
  const [categories, setCategories] = useState([]);
  const [blogLoading, setBlogLoading] = useState(false);
  const [blogSaving, setBlogSaving] = useState(false);

  const [blogForm, setBlogForm] = useState({
    title: "",
    description: "",
    content: "",
    category: "",
    tags: "",
    readTime: 5,
    isFeatured: false,
    author: "",
    coverImage: null,
    imagePreview: ""
  });

  const resetBlogForm = () => {
    setBlogForm({
      title: "",
      description: "",
      content: "",
      category: "",
      tags: "",
      readTime: 5,
      isFeatured: false,
      author: "",
      coverImage: null,
      imagePreview: ""
    });
  };

  const [videos, setVideos] = useState([]);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoSaving, setVideoSaving] = useState(false);

  const [videoForm, setVideoForm] = useState({
    sourceType: "upload", // "upload" | "link"
    title: "",
    description: "",
    videoLink: "",
    thumbnailUrl: "",
    videoFile: null,
    videoPreview: ""
  });



  const [editingBlog, setEditingBlog] = useState(null);

  const [isHomeCarouselDialogOpen, setIsHomeCarouselDialogOpen] = useState(false);
  const [isBlogDialogOpen, setIsBlogDialogOpen] = useState(false);
  const [isHomeVideosDialogOpen, setIsHomeVideosDialogOpen] = useState(false);


  const [knowMore, setKnowMore] = useState({
    sectionTitle: "",
    heading: "",
    imageHeading: "",
    description: "",
    image: "",
    imageFile: null,
    imagePreview: ""
  });


  // ─── HOME CAROUSEL FORM ───────────────────────────────────────────────────
  // mediaType: "image" | "video"
  const [homeCarouselForm, setHomeCarouselForm] = useState({
    mediaType: 'image',   // NEW: toggle between image and video
    image: null,
    imagePreview: '',
    video: null,
    videoPreview: '',
    active: true,
  });

  // FAQ STATES
  const [faqs, setFaqs] = useState([]);
  const [faqForm, setFaqForm] = useState({
    question: "",
    answer: "",
  });
  const [editingFaq, setEditingFaq] = useState(null);
  const [faqLoading, setFaqLoading] = useState(false);
  const [faqDialogOpen, setFaqDialogOpen] = useState(false);


  // File upload handler
  const handleFileUpload = (event, setForm, formKey, previewKey) => {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setForm(prev => ({
          ...prev,
          [formKey]: file,
          [previewKey]: reader.result
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  // Remove uploaded file
  const handleRemoveFile = (setForm, formKey, previewKey) => {
    setForm(prev => ({
      ...prev,
      [formKey]: null,
      [previewKey]: ''
    }));
  };

  const openConfirm = (action) => {
    setConfirmAction(() => action);
    setConfirmOpen(true);
  };


  // ─── HOME CAROUSEL FUNCTIONS ──────────────────────────────────────────────

  const handleAddHomeCarousel = async () => {
    const isVideo = homeCarouselForm.mediaType === 'video';

    if (isVideo && !homeCarouselForm.video) {
      toast.error("Please select a video");
      return;
    }
    if (!isVideo && !homeCarouselForm.image) {
      toast.error("Please select an image");
      return;
    }

    try {
      setLoadingBanner(true);

      const formData = new FormData();

      if (isVideo) {
        // Field name MUST be "video" — matches uploadVideo.single("video") in routes
        formData.append("video", homeCarouselForm.video);
      } else {
        // Field name MUST be "image" — matches upload.single("image") in routes
        formData.append("image", homeCarouselForm.image);
      }

      const { data } = await api.post(
        "/api/hero-banners/create-hero",
        formData,
        { headers: { "Content-Type": "multipart/form-data" } }
      );

      setHomeCarousel(prev => [...prev, data]);
      resetHomeCarouselForm();
      setIsHomeCarouselDialogOpen(false);

      toast.success("Slide uploaded successfully");
    } catch (err) {
      toast.error("Upload failed");
    } finally {
      setLoadingBanner(false);
    }
  };


  useEffect(() => {
    fetchHeroBanners();
  }, []);

  const fetchHeroBanners = async () => {
    try {
      const { data } = await api.get("api/hero-banners/admin");
      setHomeCarousel(data);
    } catch (err) {
      console.error(err);
    }
  };



  const handleDeleteHomeCarousel = (id) => {
    openConfirm(async () => {
      try {
        setConfirmLoading(true);
        await api.delete(`/api/hero-banners/${id}`);
        setHomeCarousel(prev =>
          prev.filter(b => b._id !== id)
        );
        toast.success("Slide deleted");
      } catch {
        toast.error("Delete failed");
      } finally {
        setConfirmLoading(false);
        setConfirmOpen(false);
      }
    });
  };



  const moveHomeCarouselSlide = async (id, direction) => {
    const index = homeCarousel.findIndex(b => b._id === id);
    if (index === -1) return;

    const updated = [...homeCarousel];

    if (direction === "up" && index > 0) {
      [updated[index], updated[index - 1]] =
        [updated[index - 1], updated[index]];
    }

    if (direction === "down" && index < updated.length - 1) {
      [updated[index], updated[index + 1]] =
        [updated[index + 1], updated[index]];
    }

    const reordered = updated.map((b, i) => ({
      ...b,
      order: i + 1,
    }));

    setHomeCarousel(reordered);

    try {
      await Promise.all(
        reordered.map(b =>
          api.put(`/api/hero-banners/${b._id}`, { order: b.order })
        )
      );
    } catch {
      toast.error("Order update failed");
    }
  };


  const resetHomeCarouselForm = () => {
    setHomeCarouselForm({
      mediaType: 'image',
      image: null,
      imagePreview: '',
      video: null,
      videoPreview: '',
      active: true,
    });
  };


  // ─── ABOUT US FUNCTIONS ───────────────────────────────────────────────────
  useEffect(() => {
    fetchAbout();
  }, []);

  const fetchAbout = async () => {
    try {
      const { data } = await api.get("/api/aboutus");
      setAbout(data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (about?.heroTitle) {
      setHeroTitle(about.heroTitle);
    }
  }, [about]);

  const handleSaveHeroTitle = async () => {
    try {
      const { data } = await api.put("/api/aboutus/hero-title", {
        heroTitle,
      });

      toast.success(data.message);
      fetchAbout();
    } catch (err) {
      toast.error(err.response?.data?.message || "Error saving");
    }
  };

  const handleAddHighlight = async () => {
    if (!newHighlight.trim()) return;

    try {
      await api.post("/api/aboutus/highlight", {
        text: newHighlight,
      });

      toast.success("Highlight added");
      setNewHighlight("");
      fetchAbout();
    } catch {
      toast.error("Error adding highlight");
    }
  };

  const handleDeleteHighlight = async (id) => {
    try {
      await api.delete(`/api/aboutus/highlight/${id}`);
      toast.success("Deleted");
      fetchAbout();
    } catch {
      toast.error("Error deleting");
    }
  };

  const handleAddVideo = async (file) => {
    if (!file) return;

    const formData = new FormData();
    formData.append("video", file);

    try {
      setLoadingVideo(true);

      await api.post("/api/aboutus/video", formData);

      toast.success("Video uploaded");
      fetchAbout();
    } catch {
      toast.error("Upload failed");
    } finally {
      setLoadingVideo(false);
    }
  };



  const handleDeleteVideo = async (id) => {
    try {
      await api.delete(`/api/aboutus/video/${id}`);
      toast.success("Deleted");
      fetchAbout();
    } catch {
      toast.error("Error deleting");
    }
  };


  const handleSaveKnowMore = async () => {
    const formData = new FormData();
    formData.append("sectionTitle", knowMore.sectionTitle);
    formData.append("heading", knowMore.heading);
    formData.append("imageHeading", knowMore.imageHeading);
    formData.append("description", knowMore.description);

    if (knowMore.imageFile) {
      formData.append("image", knowMore.imageFile);
    }

    try {
      setLoadingKnowMore(true);

      await api.put("/api/aboutus/know-more", formData);

      toast.success("Updated");
      fetchAbout();
    } catch {
      toast.error("Error updating");
    } finally {
      setLoadingKnowMore(false);
    }
  };



  const handleDeleteKnowMoreImage = async () => {
    await api.delete("/api/aboutus/know-more/image");
    fetchAbout();
  };

  useEffect(() => {
    if (about?.knowMore) {
      setKnowMore({
        sectionTitle: about.knowMore.sectionTitle || "",
        heading: about.knowMore.heading || "",
        imageHeading: about.knowMore.imageHeading || "",
        description: about.knowMore.description || "",
        image: about.knowMore.image || "",
        imageFile: null,
        imagePreview: about.knowMore.image || ""
      });
    }
  }, [about]);


  // ─── BLOG ERROR / VALIDATION HELPER ───────────────────────────────────────
  const extractErrorMessage = (err, fallback = "Something went wrong. Please try again.") => {
    return (
      err?.response?.data?.message ||
      err?.message ||
      fallback
    );
  };

  const validateBlogForm = (isEdit = false) => {
    if (!blogForm.title || !blogForm.title.trim()) {
      toast.error("Title is required.");
      return false;
    }
    if (!blogForm.description || !blogForm.description.trim()) {
      toast.error("Description is required.");
      return false;
    }
    if (!blogForm.category || !blogForm.category.trim()) {
      toast.error("Category is required.");
      return false;
    }
    if (!blogForm.content || !blogForm.content.trim()) {
      toast.error("Blog content is required.");
      return false;
    }
    if (!isEdit && !blogForm.coverImage) {
      toast.error("Please upload a featured image.");
      return false;
    }
    if (blogForm.coverImage && blogForm.coverImage instanceof File) {
      const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
      if (!allowedTypes.includes(blogForm.coverImage.type)) {
        toast.error("Only JPG, JPEG, PNG, and WEBP images are allowed.");
        return false;
      }
      const maxSize = 5 * 1024 * 1024; // 5 MB
      if (blogForm.coverImage.size > maxSize) {
        toast.error("Image size must be less than 5 MB.");
        return false;
      }
    }
    return true;
  };

  // ─── BLOG FUNCTIONS ───────────────────────────────────────────────────────
  useEffect(() => {
    fetchCategories();
    fetchBlogs();
  }, []);

  const fetchCategories = async () => {
    try {
      const { data } = await api.get("/api/blog-categories");
      setCategories(data);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to load categories"));
    }
  };

  const fetchBlogs = async () => {
    try {
      setBlogLoading(true);
      const { data } = await api.get("/api/blogs");
      setBlogs(Array.isArray(data) ? data : data.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, "Failed to load blogs"));
    } finally {
      setBlogLoading(false);
    }
  };

  const handleCreateBlog = async () => {
    if (!validateBlogForm(false)) return;

    try {
      setBlogSaving(true);

      const formData = new FormData();
      Object.keys(blogForm).forEach((key) => {
        if (key === "coverImage") {
          if (blogForm.coverImage)
            formData.append("coverImage", blogForm.coverImage);
        } else if (key !== "imagePreview") {
          formData.append(key, blogForm[key]);
        }
      });

      const res = await api.post("/api/blogs", formData);

      const successMsg = res.data?.message || "Blog created successfully.";
      toast.success(successMsg);
      resetBlogForm();
      setIsBlogDialogOpen(false);
      fetchBlogs();

    } catch (err) {
      console.error(err);
      toast.error(extractErrorMessage(err, "Failed to save blog."));
    } finally {
      setBlogSaving(false);
    }
  };

  const handleUpdateBlog = async () => {
    if (!validateBlogForm(true)) return;

    try {
      setBlogSaving(true);

      const formData = new FormData();
      Object.keys(blogForm).forEach((key) => {
        if (key === "coverImage") {
          if (blogForm.coverImage && blogForm.coverImage instanceof File)
            formData.append("coverImage", blogForm.coverImage);
        } else if (key !== "imagePreview") {
          formData.append(key, blogForm[key]);
        }
      });

      const res = await api.put(`/api/blogs/${editingBlog._id}`, formData);

      const successMsg = res.data?.message || "Blog updated successfully.";
      toast.success(successMsg);
      setEditingBlog(null);
      resetBlogForm();
      setIsBlogDialogOpen(false);
      fetchBlogs();

    } catch (err) {
      console.error(err);
      toast.error(extractErrorMessage(err, "Failed to save blog."));
    } finally {
      setBlogSaving(false);
    }
  };

  const handleDeleteBlog = (id) => {
    openConfirm(async () => {
      try {
        setConfirmLoading(true);
        const res = await api.delete(`/api/blogs/${id}`);
        const successMsg = res.data?.message || "Blog deleted successfully.";
        toast.success(successMsg);
        fetchBlogs();
      } catch (err) {
        toast.error(extractErrorMessage(err, "Delete failed"));
      } finally {
        setConfirmLoading(false);
        setConfirmOpen(false);
      }
    });
  };



  // ─── HOME VIDEOS FUNCTIONS ────────────────────────────────────────────────
  useEffect(() => {
    fetchVideos();
  }, []);

  const fetchVideos = async () => {
    try {
      setVideoLoading(true);
      const { data } = await api.get("/api/videos?admin=true");
      setVideos(data);
    } catch {
      toast.error("Failed to load videos");
    } finally {
      setVideoLoading(false);
    }
  };


  const handleUploadVideo = async () => {
    const isLinkMode = videoForm.sourceType === "link";

    if (isLinkMode) {
      if (!videoForm.videoLink.trim()) {
        toast.error("Please enter a YouTube Shorts, Instagram Reels, or video URL");
        return;
      }
      if (!/^https?:\/\//i.test(videoForm.videoLink.trim())) {
        toast.error("Video link must start with http:// or https://");
        return;
      }
    } else if (!videoForm.videoFile) {
      toast.error("Please select a video file or switch to Video Link");
      return;
    }

    try {
      setVideoSaving(true);

      if (isLinkMode) {
        await api.post("/api/videos", {
          title: videoForm.title.trim(),
          description: videoForm.description.trim(),
          videoLink: videoForm.videoLink.trim(),
          thumbnailUrl: videoForm.thumbnailUrl.trim(),
        });
        toast.success("Video link added");
      } else {
        const formData = new FormData();
        formData.append("title", videoForm.title);
        formData.append("description", videoForm.description);
        formData.append("video", videoForm.videoFile);

        await api.post("/api/videos", formData);
        toast.success("Video uploaded");
      }

      setVideoForm({
        sourceType: "upload",
        title: "",
        description: "",
        videoLink: "",
        thumbnailUrl: "",
        videoFile: null,
        videoPreview: ""
      });
      setIsHomeVideosDialogOpen(false);
      fetchVideos();

    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save video");
    } finally {
      setVideoSaving(false);
    }
  };

  const handleToggleVideo = async (id) => {
    try {
      await api.put(`/api/videos/${id}/toggle`);
      fetchVideos();
    } catch {
      toast.error("Failed to update status");
    }
  };


  const handleDeleteVideoCMS = (id) => {
    openConfirm(async () => {
      try {
        setConfirmLoading(true);
        await api.delete(`/api/videos/${id}`);
        toast.success("Deleted successfully");
        fetchVideos();
      } catch {
        toast.error("Delete failed");
      } finally {
        setConfirmLoading(false);
        setConfirmOpen(false);
      }
    });
  };

  /* ─── FAQ FUNCTIONS ─────────────────────────────────────────────────────── */

  const fetchFaqs = async () => {
    try {
      const { data } = await api.get("/api/faqs/admin");
      setFaqs(data);
    } catch {
      toast.error("Failed to load FAQs");
    }
  };

  useEffect(() => {
    fetchFaqs();
  }, []);

  const handleSaveFaq = async () => {
    try {
      setFaqLoading(true);

      if (editingFaq) {
        await api.put(`/api/faqs/${editingFaq._id}`, faqForm);
        toast.success("FAQ updated");
      } else {
        await api.post("/api/faqs", faqForm);
        toast.success("FAQ added");
      }

      setFaqForm({ question: "", answer: "" });
      setEditingFaq(null);
      setFaqDialogOpen(false);
      fetchFaqs();
    } catch {
      toast.error("Save failed");
    } finally {
      setFaqLoading(false);
    }
  };

  const handleDeleteFaq = (id) => {
    openConfirm(async () => {
      try {
        setConfirmLoading(true);
        await api.delete(`/api/faqs/${id}`);
        toast.success("FAQ deleted");
        fetchFaqs();
      } catch {
        toast.error("Delete failed");
      } finally {
        setConfirmLoading(false);
        setConfirmOpen(false);
      }
    });
  };




  return (
    <div className="space-y-6">
      <Tabs defaultValue="homeCarousel" className="w-full">
     <TabsList className="flex w-full overflow-x-auto scrollbar-hide">
      <TabsTrigger value="homeCarousel" className="flex-shrink-0 text-xs sm:text-sm px-2 sm:px-4">
    Home Carousel
  </TabsTrigger>
  <TabsTrigger value="about" className="flex-shrink-0 text-xs sm:text-sm px-2 sm:px-4">
    About Us
  </TabsTrigger>
  <TabsTrigger value="blog" className="flex-shrink-0 text-xs sm:text-sm px-2 sm:px-4">
    Blog
  </TabsTrigger>
  <TabsTrigger value="homeVideos" className="flex-shrink-0 text-xs sm:text-sm px-2 sm:px-4">
    Home Videos
  </TabsTrigger>
  <TabsTrigger value="faq" className="flex-shrink-0 text-xs sm:text-sm px-2 sm:px-4">
    FAQ
  </TabsTrigger>
  <TabsTrigger value="fuelEarnShare" className="flex-shrink-0 text-xs sm:text-sm px-2 sm:px-4">
    Fuel • Share • Earn
  </TabsTrigger>
        </TabsList>

        {/* ═══════════════════════════════════════════════════════════════════
            HOME CAROUSEL TAB
        ════════════════════════════════════════════════════════════════════ */}
        <TabsContent value="homeCarousel" className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Manage Home Carousel Slides</h3>
            {/* <Dialog
              open={isHomeCarouselDialogOpen}
              onOpenChange={(open) => {
                setIsHomeCarouselDialogOpen(open);
                if (!open) resetHomeCarouselForm();
              }}
            >
              <DialogTrigger asChild>
                <Button className="bg-blue-600 hover:bg-blue-700 text-white">
                  <Plus size={20} className="mr-2" />
                  Add Slide
                </Button>
              </DialogTrigger> */}
     <Dialog
  open={isHomeCarouselDialogOpen}
  onOpenChange={(open) => {
    // Only allow opening via button click (which checks length first)
    // Only allow closing freely
    if (!open) {
      setIsHomeCarouselDialogOpen(false);
      resetHomeCarouselForm();
    }
  }}
>
  <DialogTrigger asChild>
   
    <Button
  className="bg-blue-600 hover:bg-blue-700 text-white"
  onClick={() => {
    if (homeCarousel.length > 0) {
      toast.error("Delete the existing slide before adding a new one");
      return;
    }
    setIsHomeCarouselDialogOpen(true);
  
  }}
>
  <Plus size={20} className="mr-2" />
  Add Slide
</Button>
  </DialogTrigger>

              <DialogContent className="bg-[#2a2a2a] border-gray-700 text-white w-[95vw] max-w-md max-h-[90vh] overflow-y-auto mx-auto">
                <DialogHeader>
                  <DialogTitle>Add Home Carousel Slide</DialogTitle>
                </DialogHeader>

                <div className="space-y-4 py-4">

                  {/* ── Media Type Toggle ── */}
                  <div className="flex gap-2 p-1 bg-gray-800 rounded-lg">
                    <button
                      type="button"
                      onClick={() => {
                        setHomeCarouselForm(prev => ({
                          ...prev,
                          mediaType: 'image',
                          // clear video selection when switching
                          video: null,
                          videoPreview: ''
                        }));
                      }}
                      className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                        homeCarouselForm.mediaType === 'image'
                          ? 'bg-blue-600 text-white'
                          : 'text-gray-400 hover:text-white'
                      }`}
                    >
                      <ImageIcon size={16} />
                      Image
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHomeCarouselForm(prev => ({
                          ...prev,
                          mediaType: 'video',
                          // clear image selection when switching
                          image: null,
                          imagePreview: ''
                        }));
                      }}
                      className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-md text-sm font-medium transition-colors ${
                        homeCarouselForm.mediaType === 'video'
                          ? 'bg-blue-600 text-white'
                          : 'text-gray-400 hover:text-white'
                      }`}
                    >
                      <Film size={16} />
                      Video
                    </button>
                  </div>

                  {/* ── Image Upload ── */}
                  {homeCarouselForm.mediaType === 'image' && (
                    <div>
                      <Label>Image</Label>
                      {homeCarouselForm.imagePreview ? (
                        <div className="relative mt-2">
                          <img
                            src={homeCarouselForm.imagePreview}
                            alt="Preview"
                            className="w-full h-48 object-cover rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveFile(setHomeCarouselForm, 'image', 'imagePreview')
                            }
                            className="absolute top-2 right-2 bg-red-600 text-white p-1 rounded-full"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      ) : (
                        <div className="mt-2">
                          <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-700 border-dashed rounded-lg cursor-pointer bg-gray-800 hover:bg-gray-700">
                            <div className="flex flex-col items-center justify-center pt-5 pb-6">
                              <Upload className="w-8 h-8 mb-2 text-gray-400" />
                              <p className="mb-2 text-sm text-gray-400">Click to upload image</p>
                              <p className="text-xs text-gray-500">PNG, JPG, GIF up to 10MB</p>
                            </div>
                            <input
                              type="file"
                              className="hidden"
                              accept="image/*"
                              onChange={(e) =>
                                handleFileUpload(e, setHomeCarouselForm, 'image', 'imagePreview')
                              }
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ── Video Upload ── */}
                  {homeCarouselForm.mediaType === 'video' && (
                    <div>
                      <Label>Video</Label>
                      {homeCarouselForm.videoPreview ? (
                        <div className="relative mt-2">
                          <video
                            src={homeCarouselForm.videoPreview}
                            className="w-full h-48 object-cover rounded-lg"
                            controls
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveFile(setHomeCarouselForm, 'video', 'videoPreview')
                            }
                            className="absolute top-2 right-2 bg-red-600 text-white p-1 rounded-full"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      ) : (
                        <div className="mt-2">
                          <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-700 border-dashed rounded-lg cursor-pointer bg-gray-800 hover:bg-gray-700">
                            <div className="flex flex-col items-center justify-center pt-5 pb-6">
                              <Film className="w-8 h-8 mb-2 text-gray-400" />
                              <p className="mb-2 text-sm text-gray-400">Click to upload video</p>
                              <p className="text-xs text-gray-500">MP4, MOV, WEBM up to 100MB</p>
                            </div>
                            <input
                              type="file"
                              className="hidden"
                              accept="video/*"
                              onChange={(e) =>
                                handleFileUpload(e, setHomeCarouselForm, 'video', 'videoPreview')
                              }
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <Label>Active</Label>
                    <Switch
                      checked={homeCarouselForm.active}
                      onCheckedChange={(checked) =>
                        setHomeCarouselForm({ ...homeCarouselForm, active: checked })
                      }
                    />
                  </div>

                  <Button
                    onClick={handleAddHomeCarousel}
                    disabled={loadingBanner}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {loadingBanner ? "Uploading..." : "Add Slide"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* ── Carousel List ── */}
          <div className="space-y-3">
            {homeCarousel
              .slice((carouselPage - 1) * cmsPerPage, carouselPage * cmsPerPage)
              .map((slide, localIndex) => {
                const index = (carouselPage - 1) * cmsPerPage + localIndex;
                return (
              <div
                key={slide._id}
               className="bg-[#2a2a2a] rounded-lg shadow-sm p-3 flex gap-2 sm:gap-4 border border-gray-700 min-w-0"
              >
                {/* Thumbnail: show image or video depending on mediaType */}
                <div className="w-20 h-14 sm:w-32 sm:h-20 rounded-md overflow-hidden flex-shrink-0 bg-gray-800">
                  {slide.mediaType === 'video' ? (
                    <video
                      src={slide.video?.url}
                      className="w-full h-full object-cover"
                      muted
                      playsInline
                      preload="metadata"
                    />
                  ) : (
                    <img
                      src={slide.image?.url}
                      alt="Hero Banner"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                <div className="flex-1">
                  <div className="flex items-start justify-between">
                    <div className="flex flex-col gap-1">
                      {/* Media type badge */}
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-full w-fit ${
                        slide.mediaType === 'video'
                          ? 'bg-purple-900 text-purple-300'
                          : 'bg-blue-900 text-blue-300'
                      }`}>
                        {slide.mediaType === 'video'
                          ? <><Film size={10} /> Video</>
                          : <><ImageIcon size={10} /> Image</>
                        }
                      </span>

                      <span className={`px-2 py-1 text-xs font-medium rounded-full w-fit ${
                        slide.isActive
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {slide.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => moveHomeCarouselSlide(slide._id, 'up')}
                    disabled={index === 0}
                    className="p-1 text-gray-300 hover:bg-gray-700 rounded disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <MoveUp size={18} />
                  </button>
                  <button
                    onClick={() => moveHomeCarouselSlide(slide._id, 'down')}
                    disabled={index === homeCarousel.length - 1}
                    className="p-1 text-gray-300 hover:bg-gray-700 rounded disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <MoveDown size={18} />
                  </button>
                  <button
                    onClick={() => handleDeleteHomeCarousel(slide._id)}
                    className="p-1 text-red-400 hover:bg-red-900 rounded"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
                );
              })}
          </div>
          <AdminPagination
            currentPage={carouselPage}
            totalItems={homeCarousel.length}
            itemsPerPage={cmsPerPage}
            onPageChange={setCarouselPage}
            onItemsPerPageChange={setCmsPerPage}
            pageSizeOptions={[6, 12, 24]}
            itemLabel="slides"
          />
        </TabsContent>


        {/* ═══════════════════════════════════════════════════════════════════
            ABOUT US TAB  (unchanged)
        ════════════════════════════════════════════════════════════════════ */}
        <TabsContent value="about" className="space-y-6">
          {/* HERO TITLE CARD */}
          <div className="bg-[#2a2a2a] rounded-lg border border-gray-700 p-6">
            <div className="flex items-center gap-3 mb-4">
              <Users className="text-blue-400" size={20} />
              <h4 className="text-lg font-semibold text-white">Hero Title</h4>
            </div>

            <Input
              value={heroTitle}
              onChange={(e) => setHeroTitle(e.target.value)}
              className="bg-gray-800 border-gray-700 text-white"
              placeholder="Enter Hero Title"
            />

            <Button
              onClick={handleSaveHeroTitle}
              className="mt-4 bg-blue-600 hover:bg-blue-700 text-white"
            >
              Save Changes
            </Button>
          </div>



          {/* HIGHLIGHTS CARD */}
          <div className="bg-[#2a2a2a] rounded-lg border border-gray-700 p-6">
            <div className="flex items-center gap-3 mb-4">
              <Tag className="text-blue-400" size={20} />
              <h4 className="text-lg font-semibold text-white">Highlights</h4>
            </div>

            <div className="flex gap-2 mb-4">
              <Input
                value={newHighlight}
                onChange={(e) => setNewHighlight(e.target.value)}
                className="bg-gray-800 border-gray-700 text-white"
                placeholder="Add new highlight"
              />
              <Button onClick={handleAddHighlight} className="bg-blue-600">
                Add
              </Button>
            </div>

            <div className="space-y-2">
              {about?.highlights?.map((h) => (
                <div
                  key={h._id}
                  className="flex items-center justify-between bg-gray-800 p-3 rounded-md"
                >
                  <span className="text-gray-300">{h.text}</span>
                  <button
                    onClick={() => handleDeleteHighlight(h._id)}
                    className="text-red-400 hover:text-red-600"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>



          {/* VIDEOS CARD */}
          <div className="bg-[#2a2a2a] rounded-lg border border-gray-700 p-6">
            <div className="flex items-center gap-3 mb-4">
              <Film className="text-blue-400" size={20} />
              <h4 className="text-lg font-semibold text-white">About Videos</h4>
            </div>

            <label className="relative flex flex-col items-center justify-center w-full h-32 border-2 border-gray-700 border-dashed rounded-lg cursor-pointer bg-gray-800 hover:bg-gray-700 mb-4">

              {loadingVideo && (
                <div className="absolute inset-0 bg-black/70 flex items-center justify-center rounded-lg">
                  <span className="text-white animate-pulse">Uploading...</span>
                </div>
              )}

              <Film className="w-8 h-8 mb-2 text-gray-400" />
              <p className="text-sm text-gray-400">Click to upload video</p>

              <input
                type="file"
                hidden
                disabled={loadingVideo}
                accept="video/*"
                onChange={(e) => handleAddVideo(e.target.files[0])}
              />
            </label>


            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {about?.videos?.map((v) => (
                <div
                  key={v._id}
                  className="relative bg-gray-800 rounded-lg overflow-hidden"
                >
                  <video
                    src={v.videoUrl}
                    controls
                    className="w-full h-48 object-cover"
                  />

                  <button
                    onClick={() => handleDeleteVideo(v._id)}
                    className="absolute top-2 right-2 bg-red-600 p-1 rounded-full"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>



          {/* KNOW MORE CARD */}
          <div className="bg-[#2a2a2a] rounded-lg border border-gray-700 p-6 space-y-4">
            <div className="flex items-center gap-3 mb-2">
              <ImageIcon className="text-blue-400" size={20} />
              <h4 className="text-lg font-semibold text-white">Know More Section</h4>
            </div>

            <Input
              placeholder="Section Title"
              value={knowMore.sectionTitle}
              onChange={(e) =>
                setKnowMore({ ...knowMore, sectionTitle: e.target.value })
              }
              className="bg-gray-800 border-gray-700 text-white"
            />

            <Input
              placeholder="Image Heading (Text inside image)"
              value={knowMore.imageHeading}
              onChange={(e) =>
                setKnowMore({ ...knowMore, imageHeading: e.target.value })
              }
              className="bg-gray-800 border-gray-700 text-white"
            />

            <Textarea
              placeholder="Description"
              rows={4}
              value={knowMore.description}
              onChange={(e) =>
                setKnowMore({ ...knowMore, description: e.target.value })
              }
              className="bg-gray-800 border-gray-700 text-white"
            />

            {/* EXISTING IMAGE */}
            {knowMore.imagePreview && (
              <div className="relative w-full">
                <img
                  src={knowMore.imagePreview}
                  alt="Know More Preview"
                  className="w-full max-h-[400px] object-contain rounded-lg bg-gray-800"
                />

                <button
                  onClick={handleDeleteKnowMoreImage}
                  className="absolute top-2 right-2 bg-red-600 p-1 rounded-full"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            )}


            {/* UPLOAD IMAGE */}
            <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-700 border-dashed rounded-lg cursor-pointer bg-gray-800 hover:bg-gray-700">
              <Upload className="w-6 h-6 text-gray-400 mb-2" />
              <span className="text-sm text-gray-400">Upload Image</span>
              <input
                type="file"
                hidden
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files[0];
                  if (!file) return;

                  const reader = new FileReader();
                  reader.onloadend = () => {
                    setKnowMore({
                      ...knowMore,
                      imageFile: file,
                      imagePreview: reader.result
                    });
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>

            <Button
              onClick={handleSaveKnowMore}
              disabled={loadingKnowMore}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {loadingKnowMore ? "Processing..." : "Save Know More"}
            </Button>

          </div>

        </TabsContent>


        {/* ═══════════════════════════════════════════════════════════════════
            BLOG TAB  (unchanged)
        ════════════════════════════════════════════════════════════════════ */}
        <TabsContent value="blog" className="space-y-6">

          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Manage Blogs</h3>

            <Dialog
              open={isBlogDialogOpen}
              onOpenChange={(open) => {
                setIsBlogDialogOpen(open);

                if (!open) {
                  setEditingBlog(null);
                  resetBlogForm();
                }
              }}
            >
              <DialogTrigger asChild>
                <Button className="bg-blue-600 hover:bg-blue-700">
                  + Add Blog
                </Button>
              </DialogTrigger>

              <DialogContent className="bg-[#2a2a2a] border-gray-700 text-white max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>
                    {editingBlog ? "Edit Blog" : "Create Blog"}
                  </DialogTitle>
                </DialogHeader>

                <div className="space-y-4 py-4">

                  <Input
                    placeholder="Title"
                    className="bg-gray-800"
                    value={blogForm.title}
                    onChange={(e) =>
                      setBlogForm({ ...blogForm, title: e.target.value })
                    }
                  />

                  <Textarea
                    placeholder="Short Description"
                    className="bg-gray-800"
                    value={blogForm.description}
                    onChange={(e) =>
                      setBlogForm({ ...blogForm, description: e.target.value })
                    }
                  />

                  <Textarea
                    placeholder="Full Content (HTML)"
                    className="bg-gray-800"
                    rows={6}
                    value={blogForm.content}
                    onChange={(e) =>
                      setBlogForm({ ...blogForm, content: e.target.value })
                    }
                  />

                  <select
                    className="bg-gray-800 p-2 rounded w-full"
                    value={blogForm.category}
                    onChange={(e) =>
                      setBlogForm({ ...blogForm, category: e.target.value })
                    }
                  >
                    <option value="">Select Category</option>
                    {categories.map((cat) => (
                      <option key={cat._id} value={cat._id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>

                  <Input
                    placeholder="Tags (comma separated)"
                    className="bg-gray-800"
                    value={blogForm.tags}
                    onChange={(e) =>
                      setBlogForm({ ...blogForm, tags: e.target.value })
                    }
                  />

                  <Input
                    type="number"
                    placeholder="Read Time (minutes)"
                    className="bg-gray-800"
                    value={blogForm.readTime}
                    onChange={(e) =>
                      setBlogForm({ ...blogForm, readTime: e.target.value })
                    }
                  />

                  <Input
                    placeholder="Author"
                    className="bg-gray-800"
                    value={blogForm.author}
                    onChange={(e) =>
                      setBlogForm({ ...blogForm, author: e.target.value })
                    }
                  />

                  <div>
                    <Label>Cover Image</Label>

                    {blogForm.imagePreview && (
                      <img
                        src={blogForm.imagePreview}
                        className="w-full h-60 object-cover rounded mt-2"
                      />
                    )}

                    <input
                      type="file"
                      className="mt-2 cursor-pointer"
                      onChange={(e) => {
                        const file = e.target.files[0];
                        if (!file) return;

                        const reader = new FileReader();
                        reader.onloadend = () => {
                          setBlogForm({
                            ...blogForm,
                            coverImage: file,
                            imagePreview: reader.result
                          });
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </div>


                  <div className="flex items-center justify-between bg-gradient-to-r from-gray-800 to-gray-900 border border-gray-600 p-4 rounded-lg">
                    <div>
                      <p className="text-white font-semibold text-sm">Featured Blog</p>
                      <p className="text-xs text-gray-400">
                        Highlight this blog on homepage
                      </p>
                    </div>

                    <Switch
                      checked={blogForm.isFeatured}
                      onCheckedChange={(checked) =>
                        setBlogForm({ ...blogForm, isFeatured: checked })
                      }
                      className="data-[state=checked]:bg-yellow-500 data-[state=unchecked]:bg-gray-600"
                    />
                  </div>

                  <Button
                    disabled={blogSaving}
                    onClick={editingBlog ? handleUpdateBlog : handleCreateBlog}
                    className="w-full bg-blue-600"
                  >
                    {blogSaving
                      ? "Processing..."
                      : editingBlog
                        ? "Update Blog"
                        : "Create Blog"}
                  </Button>

                </div>
              </DialogContent>
            </Dialog>
          </div>

          {blogLoading ? (
            <div className="text-center py-20">Loading...</div>
          ) : (
            <>
              <div className="grid md:grid-cols-2 gap-6">
                {blogs
                  .slice((blogsPage - 1) * cmsPerPage, blogsPage * cmsPerPage)
                  .map((blog) => (
                <div
                  key={blog._id}
                  className="bg-[#2a2a2a] rounded-xl border border-gray-700 overflow-hidden"
                >
                  <img
                    src={blog.coverImage}
                    className="h-48 w-full object-cover"
                  />

                  <div className="p-4 space-y-2">
                    <h4 className="font-semibold">{blog.title}</h4>
                    <p className="text-sm text-gray-400 line-clamp-2">
                      {blog.description}
                    </p>

                    <div className="flex justify-between items-center">
                      <span className="text-xs text-blue-400">
                        {blog.category?.name}
                      </span>
                      {blog.isFeatured && (
                        <span className="text-xs bg-blue-600 px-2 py-1 rounded">
                          ⭐ Featured
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2 mt-3">
                      <Button
                        size="sm"
                        onClick={() => {
                          setEditingBlog(blog);
                          setBlogForm({
                            ...blog,
                            tags: blog.tags.join(", "),
                            imagePreview: blog.coverImage
                          });
                          setIsBlogDialogOpen(true);
                        }}
                      >
                        Edit
                      </Button>

                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleDeleteBlog(blog._id)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </div>
                ))}
              </div>
              <AdminPagination
                currentPage={blogsPage}
                totalItems={blogs.length}
                itemsPerPage={cmsPerPage}
                onPageChange={setBlogsPage}
                onItemsPerPageChange={setCmsPerPage}
                pageSizeOptions={[6, 12, 24]}
                itemLabel="blogs"
              />
            </>
          )}
        </TabsContent>


        {/* ═══════════════════════════════════════════════════════════════════
            HOME VIDEOS TAB  (unchanged)
        ════════════════════════════════════════════════════════════════════ */}
        <TabsContent value="homeVideos" className="space-y-6">

          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Manage Videos</h3>

            <Dialog open={isHomeVideosDialogOpen} onOpenChange={setIsHomeVideosDialogOpen}>
              <DialogTrigger asChild>
                <Button className="bg-blue-600 hover:bg-blue-700">
                  + Add / Upload Video
                </Button>
              </DialogTrigger>

              <DialogContent className="bg-[#2a2a2a] border-gray-700 text-white max-w-xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Add Home Video</DialogTitle>
                </DialogHeader>

                <div className="space-y-4 py-4">
                  {/* Source Type Switcher */}
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-[#1a1a1a] border border-gray-700">
                    <button
                      type="button"
                      onClick={() =>
                        setVideoForm((prev) => ({ ...prev, sourceType: "upload" }))
                      }
                      className={`py-2 px-3 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        videoForm.sourceType === "upload"
                          ? "bg-yellow-400 text-black"
                          : "text-gray-300 hover:text-white"
                      }`}
                    >
                      Upload Video File
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setVideoForm((prev) => ({ ...prev, sourceType: "link" }))
                      }
                      className={`py-2 px-3 rounded-md text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                        videoForm.sourceType === "link"
                          ? "bg-yellow-400 text-black"
                          : "text-gray-300 hover:text-white"
                      }`}
                    >
                      Paste Video Link
                    </button>
                  </div>

                  {videoForm.sourceType === "link" ? (
                    <div className="space-y-3">
                      <div>
                        <Label className="text-gray-300 text-xs mb-1 block">
                          Video Link (YouTube Shorts, Instagram Reels, TikTok, Vimeo, Facebook, or .mp4)
                        </Label>
                        <Input
                          type="url"
                          value={videoForm.videoLink}
                          onChange={(e) =>
                            setVideoForm({ ...videoForm, videoLink: e.target.value })
                          }
                          placeholder="https://www.youtube.com/shorts/... or https://www.instagram.com/reel/..."
                          className="bg-[#1a1a1a] border-gray-700 text-white"
                        />
                        <p className="text-[11px] text-gray-400 mt-1">
                          Supports YouTube Shorts, YouTube, Instagram Reels/Posts, TikTok, Vimeo, Facebook Reels, and direct .mp4/.webm links.
                        </p>
                      </div>

                      <div>
                        <Label className="text-gray-300 text-xs mb-1 block">
                          Custom Cover Thumbnail URL (Optional)
                        </Label>
                        <Input
                          type="url"
                          value={videoForm.thumbnailUrl}
                          onChange={(e) =>
                            setVideoForm({ ...videoForm, thumbnailUrl: e.target.value })
                          }
                          placeholder="https://... (auto-detected for YouTube)"
                          className="bg-[#1a1a1a] border-gray-700 text-white"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {videoForm.videoPreview && (
                        <video
                          src={videoForm.videoPreview}
                          className="w-full h-56 object-cover rounded"
                          controls
                        />
                      )}

                      <input
                        className='cursor-pointer'
                        type="file"
                        accept="video/*"
                        onChange={(e) => {
                          const file = e.target.files[0];
                          if (!file) return;

                          const reader = new FileReader();
                          reader.onloadend = () => {
                            setVideoForm({
                              ...videoForm,
                              videoFile: file,
                              videoPreview: reader.result
                            });
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </div>
                  )}

                  <Button
                    disabled={videoSaving}
                    onClick={handleUploadVideo}
                    className="w-full bg-blue-600 hover:bg-blue-700"
                  >
                    {videoSaving
                      ? "Saving..."
                      : videoForm.sourceType === "link"
                      ? "Add Video Link"
                      : "Upload Video"}
                  </Button>

                </div>
              </DialogContent>
            </Dialog>
          </div>


          {videoLoading ? (
            <div className="text-center py-20">Loading...</div>
          ) : (
            <>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">

                {videos
                  .slice((videosPage - 1) * cmsPerPage, videosPage * cmsPerPage)
                  .map((video) => (
                <div
                  key={video._id}
                  className="bg-[#2a2a2a] rounded-xl border border-gray-700 overflow-hidden relative"
                >
                  {video.videoUrl ? (
                    <video
                      src={video.videoUrl}
                      className="h-48 w-full object-cover"
                      controls
                    />
                  ) : video.thumbnailUrl ? (
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title || "Video thumbnail"}
                      className="h-48 w-full object-cover"
                    />
                  ) : video.embedUrl ? (
                    <iframe
                      src={video.embedUrl}
                      title={video.title || "Embedded video"}
                      className="h-48 w-full border-0 bg-black"
                      allow="encrypted-media; picture-in-picture"
                    />
                  ) : (
                    <div className="h-48 w-full bg-black flex items-center justify-center text-gray-400 text-xs">
                      External Video Link
                    </div>
                  )}

                  {video.platform && video.platform !== "upload" && (
                    <span className="absolute top-2 left-2 bg-black/80 border border-yellow-400/50 text-yellow-400 text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full">
                      {video.platform === "youtube"
                        ? "YouTube"
                        : video.platform === "instagram"
                        ? "Instagram"
                        : video.platform}
                    </span>
                  )}

                  <button
                    onClick={() => handleDeleteVideoCMS(video._id)}
                    className="absolute top-2 right-2 bg-red-600 hover:bg-red-700 p-2 rounded-full"
                  >
                    <Trash2 size={16} className="text-white" />
                  </button>

                  {(video.title || video.watchUrl) && (
                    <div className="px-4 pt-3 flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-gray-200 truncate">
                        {video.title || video.watchUrl}
                      </p>
                      {video.watchUrl && (
                        <a
                          href={video.watchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] text-yellow-400 hover:underline shrink-0"
                        >
                          Open
                        </a>
                      )}
                    </div>
                  )}

                  <div className="p-4 flex items-center justify-between">

                    <span
                      className={`text-xs px-3 py-1 rounded-full font-semibold ${video.isActive
                        ? "bg-green-600 text-white"
                        : "bg-gray-600 text-white"
                        }`}
                    >
                      {video.isActive ? "ACTIVE" : "INACTIVE"}
                    </span>

                    <Button
                      size="sm"
                      onClick={() => handleToggleVideo(video._id)}
                      className={
                        video.isActive
                          ? "bg-yellow-600 hover:bg-yellow-700 text-white"
                          : "bg-green-600 hover:bg-green-700 text-white"
                      }
                    >
                      {video.isActive ? "Deactivate" : "Activate"}
                    </Button>

                  </div>

                </div>
                ))}
              </div>
              <AdminPagination
                currentPage={videosPage}
                totalItems={videos.length}
                itemsPerPage={cmsPerPage}
                onPageChange={setVideosPage}
                onItemsPerPageChange={setCmsPerPage}
                pageSizeOptions={[6, 12, 24]}
                itemLabel="videos"
              />
            </>
          )}
        </TabsContent>

        {/* ═══════════════════════════════════════════════════════════════════
            FAQ TAB  (unchanged)
        ════════════════════════════════════════════════════════════════════ */}
        <TabsContent value="faq" className="space-y-6">

          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">Manage FAQs</h3>

            <Dialog
              open={faqDialogOpen}
              onOpenChange={(open) => {
                setFaqDialogOpen(open);
                if (!open) {
                  setFaqForm({
                    question: "",
                    answer: "",
                  });
                  setEditingFaq(null);
                }
              }}
            >
              <DialogTrigger asChild>
                <Button className="bg-blue-600 hover:bg-blue-700">
                  <Plus size={18} className="mr-2" />
                  Add FAQ
                </Button>
              </DialogTrigger>

              <DialogContent className="bg-[#2a2a2a] border-gray-700 text-white max-w-lg">
                <DialogHeader>
                  <DialogTitle>
                    {editingFaq ? "Edit FAQ" : "Add FAQ"}
                  </DialogTitle>
                </DialogHeader>

                <div className="space-y-4 py-4">

                  <Input
                    placeholder="Question"
                    className="bg-gray-800"
                    value={faqForm.question}
                    onChange={(e) =>
                      setFaqForm({ ...faqForm, question: e.target.value })
                    }
                  />

                  <Textarea
                    placeholder="Answer"
                    rows={4}
                    className="bg-gray-800"
                    value={faqForm.answer}
                    onChange={(e) =>
                      setFaqForm({ ...faqForm, answer: e.target.value })
                    }
                  />

                  <Button
                    disabled={faqLoading}
                    onClick={handleSaveFaq}
                    className="w-full bg-blue-600"
                  >
                    {faqLoading
                      ? "Saving..."
                      : editingFaq
                        ? "Update FAQ"
                        : "Add FAQ"}
                  </Button>

                </div>
              </DialogContent>
            </Dialog>
          </div>

          {/* FAQ LIST */}
          <div className="space-y-4">
            {faqs
              .slice((faqsPage - 1) * cmsPerPage, faqsPage * cmsPerPage)
              .map((faq) => (
              <div
                key={faq._id}
                className="bg-[#2a2a2a] border border-gray-700 rounded-lg p-4"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-xs text-blue-400 uppercase">
                      {faq.category}
                    </span>
                    <h4 className="font-semibold mt-1">
                      {faq.question}
                    </h4>
                    <p className="text-sm text-gray-400 mt-2">
                      {faq.answer}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => {
                        setEditingFaq(faq);
                        setFaqForm({
                          category: faq.category,
                          question: faq.question,
                          answer: faq.answer,
                        });
                        setFaqDialogOpen(true);
                      }}
                    >
                      <Edit size={14} />
                    </Button>

                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleDeleteFaq(faq._id)}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>
              </div>
            ))}

            {faqs.length === 0 && (
              <div className="text-center text-gray-400 py-10">
                No FAQs found
              </div>
            )}
          </div>
          <AdminPagination
            currentPage={faqsPage}
            totalItems={faqs.length}
            itemsPerPage={cmsPerPage}
            onPageChange={setFaqsPage}
            onItemsPerPageChange={setCmsPerPage}
            pageSizeOptions={[6, 12, 24]}
            itemLabel="FAQs"
          />

        </TabsContent>

        <TabsContent value="fuelEarnShare" className="space-y-6">
          <AdminFuelEarnShare embedded />
        </TabsContent>
      </Tabs>



      <ConfirmDialog
        open={confirmOpen}
        onClose={setConfirmOpen}
        onConfirm={() => confirmAction && confirmAction()}
        loading={confirmLoading}
      />

    </div>
  );
}